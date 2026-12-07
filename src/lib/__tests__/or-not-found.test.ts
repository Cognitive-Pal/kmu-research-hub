import { isNotFound } from "@tanstack/react-router"
import { describe, expect, it } from "vitest"
import { AppError } from "@/lib/app-error"
import { orNotFound } from "@/lib/or-not-found"

describe("orNotFound", () => {
  it("passes the value through", async () => {
    await expect(orNotFound(Promise.resolve(1))).resolves.toBe(1)
  })
  it("turns NOT_FOUND into the router's notFound so SSR answers 404", async () => {
    const e = await orNotFound(
      Promise.reject(new AppError("NOT_FOUND", "Gone."))
    ).catch((x: unknown) => x)
    expect(isNotFound(e)).toBe(true)
  })
  it("rethrows any other error", async () => {
    const err = new AppError("FORBIDDEN", "Not yours.")
    await expect(orNotFound(Promise.reject(err))).rejects.toBe(err)
  })
})
