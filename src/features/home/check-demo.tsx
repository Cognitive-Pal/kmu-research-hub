import {
  Button,
  SimilarityBadge,
  SimilarityMeter,
  Skeleton,
} from "@/components/rh"
import { useTween } from "@/hooks/use-tween"
import { CHECK_EXAMPLES } from "./check-examples"
import { DEMO_CYCLE_MS } from "./use-check-demo"
import type { CSSProperties } from "react"
import type { useCheckDemo } from "./use-check-demo"

/** The demo panel: pick an example, watch the title being checked, read the result. */
export function CheckDemo({ demo }: { demo: ReturnType<typeof useCheckDemo> }) {
  const busy = demo.phase !== "done"
  const score = useTween(demo.result.score, 1100)
  return (
    <div
      className={`front-demo${demo.playing ? " is-auto" : ""}`}
      style={{ "--cycle": `${DEMO_CYCLE_MS}ms` } as CSSProperties}
    >
      <div
        className="front-demo__tabs"
        role="group"
        aria-label="Example titles"
      >
        {CHECK_EXAMPLES.map((e, i) => (
          <button
            key={e.label}
            type="button"
            className="front-chip"
            aria-pressed={demo.pick === i}
            onClick={() => demo.choose(i)}
          >
            {e.label}
          </button>
        ))}
      </div>
      <div className="front-demo__title">
        <span className="rh-overline">Example title</span>
        <p
          className={
            demo.phase === "typing"
              ? "is-typing"
              : demo.phase === "checking"
                ? "is-scanning"
                : undefined
          }
        >
          {demo.title}
        </p>
      </div>
      <SimilarityMeter
        score={score}
        className={busy ? "front-meter--busy" : undefined}
        verdict={busy ? "Checking similarity" : undefined}
        explanation={
          busy ? "Comparing your title with every thesis on record." : undefined
        }
      />
      <div className="front-matches">
        <span className="rh-overline">Closest past research</span>
        {busy
          ? [0, 1].map((i) => (
              <div
                key={i}
                className="front-match front-match--skel"
                aria-hidden="true"
              >
                <Skeleton width="82%" />
                <Skeleton width="38%" height={12} />
              </div>
            ))
          : demo.result.matches.map((m, i) => (
              <div
                key={`${demo.result.label}-${i}`}
                className="front-match front-rise"
                style={{ "--i": i } as CSSProperties}
              >
                <span className="front-match__t">{m.title}</span>
                <span className="front-match__m">{m.meta}</span>
                <SimilarityBadge score={m.score} />
              </div>
            ))}
      </div>
      <Button variant="primary" size="lg" block link={{ to: "/register" }}>
        Register to check your own title
      </Button>
    </div>
  )
}
