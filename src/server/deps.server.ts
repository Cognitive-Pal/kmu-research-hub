import { getDb } from "./db/client.server"
import { getPorts } from "./ports.server"
import type { Db } from "./db/client.server"
import type { Ports } from "./ports.server"

/** What a service needs. Server functions pass currentDeps(); DB tests pass testDeps(). */
export type Deps = { db: Db; ports: Ports }

export const currentDeps = (): Deps => ({ db: getDb(), ports: getPorts() })
