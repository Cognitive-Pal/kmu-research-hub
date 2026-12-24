import { ResearchId, SimilarityBadge, StatusBadge } from "@/components/rh"
import type { CSSProperties, ReactNode } from "react"

const STEPS: Array<{ title: string; text: string; proof: ReactNode }> = [
  {
    title: "Search the library",
    text: "See what has already been studied at IPMR, PIC and every other institute before you write a word.",
    proof: <span className="rh-tag rh-tag--static">low back pain</span>,
  },
  {
    title: "Check your idea",
    text: "Type your title. It is compared with every thesis KMU has, and you see how close the nearest ones are.",
    proof: <SimilarityBadge score={23} />,
  },
  {
    title: "Your supervisor approves",
    text: "Send the title to your supervisor. When they approve it, your research gets its permanent Research ID.",
    proof: <ResearchId value="IPMR-DPT-2026-045" className="front-stamp" />,
  },
  {
    title: "It joins the library",
    text: "Approved work is public at once. Upload the thesis when it is done, and the next student finds it.",
    proof: <StatusBadge status="completed" />,
  },
]

/** How a title becomes a library record, one step per column. */
export function HomeSteps() {
  return (
    <section className="front-sec" aria-labelledby="front-how">
      <div className="front-wrap">
        <div className="front-head front-reveal">
          <span className="rh-overline">How it works</span>
          <h2 className="front-h2" id="front-how">
            From an idea to a permanent record, in four steps
          </h2>
          <p className="front-sub">
            Every step is recorded with who acted and when, so your institute,
            your supervisor and you see the same history.
          </p>
        </div>
        <ol className="front-steps">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className="front-step front-reveal"
              style={{ "--i": i } as CSSProperties}
            >
              <span className="front-step__n">0{i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              <div className="front-step__proof">{s.proof}</div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
