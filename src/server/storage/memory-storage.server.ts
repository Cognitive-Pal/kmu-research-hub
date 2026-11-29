import type { StoragePort } from "../ports.server"

/** In-memory StoragePort for tests and local runs without a bucket. */
export function memoryStorage() {
  const objects = new Map<
    string,
    { body: Uint8Array<ArrayBuffer>; contentType: string }
  >()
  const port: StoragePort = {
    async put(key, body, contentType) {
      const bytes = new Uint8Array(await new Response(body).arrayBuffer())
      objects.set(key, { body: bytes, contentType })
    },
    async get(key) {
      const o = objects.get(key)
      return o
        ? new Response(o.body, { headers: { "content-type": o.contentType } })
        : null
    },
    async delete(key) {
      objects.delete(key)
    },
    async presignGet(key, { expiresIn }) {
      return `memory://${key}?expires=${expiresIn}`
    },
  }
  return Object.assign(port, { objects })
}
