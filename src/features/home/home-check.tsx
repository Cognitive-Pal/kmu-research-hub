import { useEffect, useRef, useState } from "react"
import { Icon } from "@/components/rh"
import { CheckDemo } from "./check-demo"
import { useCheckDemo } from "./use-check-demo"
import type { CSSProperties } from "react"
import type { IconName } from "@/components/rh/icon-paths"

const LAYERS: Array<{
  key: "exact" | "wording" | "meaning"
  icon: IconName
  name: string
  text: string
}> = [
  {
    key: "exact",
    icon: "hash",
    name: "Exact title",
    text: "Finds a title that is already on record, word for word.",
  },
  {
    key: "wording",
    icon: "file",
    name: "Wording",
    text: "Finds titles that share most of your words, in any order.",
  },
  {
    key: "meaning",
    icon: "layers",
    name: "Meaning",
    text: "Finds studies about the same question, even in different words.",
  },
]

/** True while at least 40% of the element is on screen. */
function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null)
  const [onScreen, setOnScreen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(
      ([entry]) => setOnScreen(entry?.isIntersecting ?? false),
      { threshold: 0.4 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, onScreen] as const
}

/** The duplication check explained: its three checks, and a demo that runs them on example titles. */
export function HomeCheck() {
  const [ref, onScreen] = useOnScreen<HTMLElement>()
  const demo = useCheckDemo(onScreen)
  const done = demo.phase === "done"
  return (
    <section
      ref={ref}
      className="front-sec front-sec--band"
      aria-labelledby="front-check"
    >
      <div className="front-wrap front-check">
        <div>
          <div className="front-head front-reveal">
            <span className="rh-overline">Duplication check</span>
            <h2 className="front-h2" id="front-check">
              Advice before you commit, not a verdict after
            </h2>
            <p className="front-sub">
              The check helps you choose a better topic. Every result tells you
              what you can do next.
            </p>
          </div>
          <ul
            className={`front-layers${demo.phase === "checking" ? " is-scanning" : ""}`}
          >
            {LAYERS.map((l, i) => (
              <li
                key={l.key}
                className="front-layer"
                style={{ "--i": i } as CSSProperties}
              >
                <span className="front-well">
                  <Icon name={l.icon} />
                </span>
                <div>
                  <b>{l.name}</b>
                  <span>{l.text}</span>
                </div>
                <span className="front-layer__v">
                  {done ? (
                    <span className="front-pop" key={demo.result.label}>
                      {demo.result.layers[l.key]}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
          <p className="front-trust">
            <Icon name="shield" />
            <span>
              Your title is checked inside Research Hub. It is never sent to an
              outside AI service.
            </span>
          </p>
        </div>
        <CheckDemo demo={demo} />
      </div>
    </section>
  )
}
