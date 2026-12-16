import { workerScope } from "./scope.server"
import type { AuthPort } from "./auth/auth-port.server"
import type { RateLimitName } from "./rate-limit.server"

export interface StoragePort {
  put: (
    key: string,
    body: ArrayBuffer | Uint8Array<ArrayBuffer> | ReadableStream,
    contentType: string
  ) => Promise<void>
  get: (key: string) => Promise<Response | null>
  delete: (key: string) => Promise<void>
  presignGet: (
    key: string,
    opts: { expiresIn: number; fileName: string }
  ) => Promise<string>
}
export interface MailerPort {
  send: (m: {
    to: string
    subject: string
    text: string
    html?: string
    /** Where an answer goes, when that is not our own sending address. */
    replyTo?: string
  }) => Promise<void>
}
export interface EmbedderPort {
  embed: (texts: Array<string>) => Promise<Array<Array<number>>>
}
export interface TurnstilePort {
  verify: (token: string, ip: string | null) => Promise<boolean>
}
export interface RateLimitPort {
  /** False once `key` has used up this action's limit for the current window. */
  limit: (name: RateLimitName, key: string) => Promise<boolean>
}
export interface JobSender {
  send: (jobIds: Array<string>) => Promise<void>
}
export type Ports = {
  auth: AuthPort
  storage: StoragePort
  mailer: MailerPort
  embedder: EmbedderPort
  jobs: JobSender
  turnstile: TurnstilePort
  rateLimit: RateLimitPort
  now: () => Date
}

let testPorts: Partial<Ports> | undefined
export function setTestPorts(p: Partial<Ports> | undefined) {
  testPorts = p
}

/** Ports for this invocation: the Worker scope's, with any test overrides on top. */
export function getPorts(): Ports {
  const merged: Partial<Ports> = {
    ...workerScope.getStore()?.ports,
    ...testPorts,
  }
  const { auth, storage, mailer, embedder, jobs, turnstile, rateLimit } = merged
  if (
    !auth ||
    !storage ||
    !mailer ||
    !embedder ||
    !jobs ||
    !turnstile ||
    !rateLimit
  )
    throw new Error(
      "Ports are not set: run inside the Worker scope or call setTestPorts()."
    )
  return {
    auth,
    storage,
    mailer,
    embedder,
    jobs,
    turnstile,
    rateLimit,
    now: merged.now ?? (() => new Date()),
  }
}
