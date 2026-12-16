import { createServerFn } from "@tanstack/react-start"
import {
  directoryProfileInput,
  tagAddInput,
  tagListInput,
  tagRenameInput,
  tagRetireInput,
  tagSearchInput,
} from "@/domain/tags"
import { authedMiddleware, errorMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

export const searchTagsFn = createServerFn({ method: "GET" })
  .middleware([errorMiddleware])
  .validator(validate(tagSearchInput))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { searchTagCatalogue } = await import("@/server/services/tags.server")
    return searchTagCatalogue(currentDeps(), data)
  })

export const myDirectoryProfileFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { myDirectoryProfile } = await import("@/server/services/tags.server")
    return myDirectoryProfile(currentDeps(), context.viewer)
  })

export const saveDirectoryProfileFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(directoryProfileInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { saveDirectoryProfile } =
      await import("@/server/services/tags.server")
    return saveDirectoryProfile(currentDeps(), context.viewer, data)
  })

export const listTagsFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(tagListInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { adminListTags } = await import("@/server/services/tags.server")
    return adminListTags(currentDeps(), context.viewer, data)
  })

export const addTagFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(tagAddInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { addTag } = await import("@/server/services/tags.server")
    return addTag(currentDeps(), context.viewer, data)
  })

export const renameTagFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(tagRenameInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { renameTagAsAdmin } = await import("@/server/services/tags.server")
    return renameTagAsAdmin(currentDeps(), context.viewer, data)
  })

export const retireTagFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(tagRetireInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { retireTag } = await import("@/server/services/tags.server")
    return retireTag(currentDeps(), context.viewer, data)
  })
