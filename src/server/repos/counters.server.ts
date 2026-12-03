import { sql } from "drizzle-orm"
import type { Executor } from "../db/client.server"

/** The next number for this key, starting at 1. The row lock makes concurrent callers wait, so numbers never repeat. */
export async function nextCounter(ex: Executor, key: string): Promise<number> {
  const r = await ex.execute<{ last_number: number }>(
    sql`insert into counters (key, last_number) values (${key}, 1)
        on conflict (key) do update set last_number = counters.last_number + 1
        returning last_number`
  )
  return r.rows[0]!.last_number
}
