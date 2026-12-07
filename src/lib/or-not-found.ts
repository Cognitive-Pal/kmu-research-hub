import { notFound } from "@tanstack/react-router"
import { isAppError } from "@/lib/app-error"

/** For route loaders: a NOT_FOUND AppError becomes the router's notFound, so SSR answers 404 instead of 500. */
export async function orNotFound<T>(load: Promise<T>): Promise<T> {
  try {
    return await load
  } catch (e) {
    if (isAppError(e) && e.code === "NOT_FOUND") throw notFound()
    throw e
  }
}
