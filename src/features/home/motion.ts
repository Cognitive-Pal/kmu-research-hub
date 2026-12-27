import { gsap } from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { useEffect } from "react"
import type { RefObject } from "react"

/**
 * Runs GSAP `setup` for the elements under `scope`, only for people who have not asked for
 * less motion. Everything it made is undone on unmount or when that setting changes.
 */
export function useMotion(
  scope: RefObject<HTMLElement | null>,
  setup: (root: HTMLElement) => void | (() => void)
) {
  useEffect(() => {
    const root = scope.current
    if (!root || typeof window.matchMedia !== "function") return
    gsap.registerPlugin(ScrollTrigger)
    const mm = gsap.matchMedia(root)
    let gone = false
    // GSAP copies an element's current `translate` into its own transform, so starting during a CSS
    // entrance would leave the element wherever the entrance had it: books stayed below the shelf.
    const entrances = root.getAnimations({ subtree: true })
    void Promise.allSettled(entrances.map((a) => a.finished)).then(() => {
      if (gone) return
      mm.add("(prefers-reduced-motion: no-preference)", () => setup(root))
    })
    return () => {
      gone = true
      mm.revert()
    }
    // `setup` only reads the DOM and refs, so it runs once per mount.
  }, [scope])
}
