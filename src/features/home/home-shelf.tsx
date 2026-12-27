import { Link } from "@tanstack/react-router"
import { gsap } from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { useRef, useState } from "react"
import { shelfBooks } from "@/domain/shelf"
import { recordLink } from "@/features/library/record-link"
import { useMotion } from "./motion"
import type { CSSProperties } from "react"
import type { LibraryResult } from "@/features/library/library.queries"

/** How far a book rises under the pointer, and how far to each side the others follow (px). */
const LIFT = 44
const REACH = 190
const MAX_LEAN = 5

/**
 * The newest records as thesis spines across the whole screen. Books rise under the pointer,
 * lean while the page scrolls, and the pointed or focused one is named under the shelf.
 */
export function HomeShelf({ result }: { result: LibraryResult }) {
  const books = shelfBooks(result.results)
  const [open, setOpen] = useState<LibraryResult["results"][number] | null>(
    null
  )
  const row = useRef<HTMLDivElement>(null)

  useMotion(row, (root) => {
    const items = gsap.utils.toArray<HTMLElement>(".front-book", root)
    const lift = items.map((el) =>
      gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" })
    )
    const lean = items.map((el, i) =>
      gsap.quickTo(el, "rotation", {
        duration: 0.5 + (i % 5) * 0.12,
        ease: "power2",
      })
    )
    const rest = () => lift.forEach((to) => to(0))
    const follow = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return
      const left = root.getBoundingClientRect().left - root.scrollLeft
      items.forEach((el, i) => {
        const centre = left + el.offsetLeft + el.offsetWidth / 2
        const near = Math.max(0, 1 - Math.abs(e.clientX - centre) / REACH)
        lift[i]?.(-LIFT * near * near)
      })
    }
    root.addEventListener("pointermove", follow)
    root.addEventListener("pointerleave", rest)

    const settle = gsap
      .delayedCall(0.12, () => lean.forEach((to) => to(0)))
      .pause()
    ScrollTrigger.create({
      trigger: root,
      start: "top bottom",
      end: "bottom top",
      onUpdate: (self) => {
        const angle = gsap.utils.clamp(
          -MAX_LEAN,
          MAX_LEAN,
          self.getVelocity() / 350
        )
        lean.forEach((to) => to(angle))
        settle.restart(true)
      },
    })
    return () => {
      root.removeEventListener("pointermove", follow)
      root.removeEventListener("pointerleave", rest)
    }
  })

  const total = result.total.toLocaleString("en-US")
  return (
    <div className="front-shelf">
      <div
        ref={row}
        className="front-shelf__row"
        data-filled={result.results.length > 0}
      >
        {books.map((b, i) => {
          const style = {
            "--w": `${b.width}px`,
            "--i": i,
            height: `${b.height}%`,
          } as CSSProperties
          const cls = `front-book front-book--${b.cloth}`
          const r = b.record
          return r ? (
            <Link
              key={r.id}
              {...recordLink(r)}
              className={cls}
              style={style}
              onPointerEnter={() => setOpen(r)}
              onFocus={() => setOpen(r)}
            >
              <span className="front-book__title">{r.title}</span>
              {r.year ? (
                <span className="front-book__year">{r.year}</span>
              ) : null}
            </Link>
          ) : (
            <span
              key={i}
              className={`${cls} front-book--blank`}
              style={style}
              aria-hidden="true"
            />
          )
        })}
      </div>
      <div className="front-shelf__plank">
        <p className="front-shelf__name">
          {open ? (
            <span className="rh-thesis">{open.title}</span>
          ) : result.total ? (
            "The newest theses. Open one to read its record."
          ) : (
            "No theses on the shelf yet. They appear here once a student sends one."
          )}
        </p>
        <Link to="/library">
          {result.total ? `Browse all ${total}` : "Open the library"}
        </Link>
      </div>
    </div>
  )
}
