import { describe, expect, it } from "vitest"
import { memoryStorage } from "@/server/storage/memory-storage.server"

describe("memoryStorage", () => {
  it("stores, reads back and deletes an object", async () => {
    const storage = memoryStorage()
    await storage.put(
      "a/b.pdf",
      new TextEncoder().encode("%PDF-1.7"),
      "application/pdf"
    )
    const res = await storage.get("a/b.pdf")
    expect(res?.headers.get("content-type")).toBe("application/pdf")
    expect(await res?.text()).toBe("%PDF-1.7")
    await storage.delete("a/b.pdf")
    expect(await storage.get("a/b.pdf")).toBeNull()
  })
})
