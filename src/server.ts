import "@/domain/zod-messages"
import handler from "@tanstack/react-start/server-entry"
import { workersAiEmbedder } from "@/server/ai/workers-ai.server"
import { betterAuthPort } from "@/server/auth/better-auth.server"
import { createDb } from "@/server/db/client.server"
import {
  alertOpsAboutDeadJobs,
  recordDeadLetters,
} from "@/server/jobs/dead-letter.server"
import { runHourlyTasks } from "@/server/jobs/hourly.server"
import { drainPendingJobs, runJob } from "@/server/jobs/jobs.server"
import { cloudflareRateLimits } from "@/server/rate-limit.server"
import { pausedMailer } from "@/server/mail/paused-mailer.server"
import { resendMailer } from "@/server/mail/resend.server"
import { markSent } from "@/server/repos/jobs.server"
import { workerScope } from "@/server/scope.server"
import { cloudflareTurnstile } from "@/server/turnstile.server"
import { supabaseStorage } from "@/server/storage/supabase-storage.server"
import "@/server/jobs/register-all.server"
import type { Db } from "@/server/db/client.server"
import type { Ports } from "@/server/ports.server"
import type { WorkerScope } from "@/server/scope.server"

/** Set with `wrangler secret put`; `wrangler types` only knows the plain vars. */
type Secrets = {
  /** Signs the session cookies. */
  BETTER_AUTH_SECRET: string
  SUPABASE_SECRET_KEY: string
  /** Leave unset to pause mail: messages are dropped and only logged. */
  RESEND_API_KEY?: string
  TURNSTILE_SECRET: string
}
type AppEnv = Env & Secrets

function buildPorts(env: AppEnv, db: Db): Ports {
  return {
    auth: betterAuthPort({
      db,
      secret: env.BETTER_AUTH_SECRET,
      origin: env.APP_ORIGIN,
    }),
    storage: supabaseStorage({
      url: env.SUPABASE_URL,
      secretKey: env.SUPABASE_SECRET_KEY,
      bucket: env.STORAGE_BUCKET,
    }),
    mailer: env.RESEND_API_KEY
      ? resendMailer({ apiKey: env.RESEND_API_KEY, from: env.MAIL_FROM })
      : pausedMailer(),
    embedder: workersAiEmbedder(env.AI),
    jobs: {
      send: async (ids) => {
        if (ids.length) await env.JOBS.sendBatch(ids.map((body) => ({ body })))
      },
    },
    turnstile: cloudflareTurnstile(env.TURNSTILE_SECRET),
    rateLimit: cloudflareRateLimits(env),
    now: () => new Date(),
  }
}

/**
 * Runs one invocation with its own db pool (Workers cannot share sockets across requests;
 * the pool only connects on first query). After the response, committed job ids go to the
 * queue and the pool closes, both off the critical path.
 */
async function inScope<T>(
  env: AppEnv,
  ctx: ExecutionContext,
  fn: (s: WorkerScope) => Promise<T>
): Promise<T> {
  const { pool, db } = createDb(env.HYPERDRIVE.connectionString, { max: 5 })
  const scope: WorkerScope = {
    db,
    ports: buildPorts(env, db),
    jobIds: new Set(),
  }
  try {
    return await workerScope.run(scope, () => fn(scope))
  } finally {
    ctx.waitUntil(afterInvocation(scope).finally(() => pool.end()))
  }
}

async function afterInvocation({ db, ports, jobIds }: WorkerScope) {
  if (!jobIds.size) return
  const ids = [...jobIds]
  try {
    await ports.jobs.send(ids)
    await markSent(db, ids)
  } catch (error) {
    // The cron drain picks the jobs up later.
    console.error("[queue] send failed:", error)
  }
}

export default {
  fetch: (request, env, ctx) =>
    inScope(env as AppEnv, ctx, async () => handler.fetch(request)),

  async queue(batch, env, ctx) {
    if (batch.queue.endsWith("-dlq")) {
      await inScope(env as AppEnv, ctx, ({ db }) =>
        recordDeadLetters(
          db,
          batch.messages.map((m) => String(m.body))
        )
      )
      batch.ackAll()
      return
    }
    await inScope(env as AppEnv, ctx, ({ db, ports }) =>
      Promise.all(
        batch.messages.map(async (msg) => {
          try {
            await runJob(db, ports, String(msg.body))
            msg.ack()
          } catch (error) {
            console.error("[queue] job failed:", error)
            msg.retry({ delaySeconds: 30 })
          }
        })
      )
    )
  },

  async scheduled(_controller, env, ctx) {
    await inScope(env as AppEnv, ctx, async ({ db, ports }) => {
      await runHourlyTasks(db, ports)
      // Failed jobs, and jobs whose queue message was lost: anything pending for more than 2 minutes.
      await drainPendingJobs(db, ports, { olderThanMs: 120_000, limit: 50 })
      await alertOpsAboutDeadJobs(db, ports, env.OPS_EMAIL)
    })
  },
} satisfies ExportedHandler<Env, string>
