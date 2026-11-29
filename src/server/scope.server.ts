import { AsyncLocalStorage } from "node:async_hooks"
import type { Db } from "./db/client.server"
import type { Ports } from "./ports.server"

/**
 * Per-invocation state on Workers (one fetch, queue batch or cron tick): its own db pool
 * (Workers cannot reuse sockets across requests), the ports (auth, storage, mail, embeddings,
 * jobs) built from the bindings, and the ids of jobs committed during the invocation, sent to
 * the JOBS queue when it ends.
 * Absent under Bun (scripts, tests), which use the global pool and setTestPorts().
 */
export type WorkerScope = { db: Db; ports: Ports; jobIds: Set<string> }
export const workerScope = new AsyncLocalStorage<WorkerScope>()
