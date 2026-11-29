import { describe, expect, it } from "vitest"
import { fakeEmbedder } from "@/server/ai/fake-embedder.server"

const cos = (a: Array<number>, b: Array<number>) =>
  a.reduce((s, x, i) => s + x * b[i]!, 0)

describe("fakeEmbedder", () => {
  it("returns unit vectors of 1,024 dims, closer for similar titles", async () => {
    const [a, b, c] = await fakeEmbedder().embed([
      "core stability exercises low back pain nurses",
      "core stability exercise low back pain in nurses",
      "dental anxiety in school children",
    ])
    expect(a!.length).toBe(1024)
    expect(cos(a!, a!)).toBeCloseTo(1)
    expect(cos(a!, b!)).toBeGreaterThan(cos(a!, c!))
  })
})
