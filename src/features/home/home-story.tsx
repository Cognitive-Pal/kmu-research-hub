import { gsap } from "gsap"
import { useRef, useState } from "react"
import { SimilarityBadge } from "@/components/rh"
import { useMotion } from "./motion"

/** Made-up example: no real record or Research ID appears here. */
const TITLE =
  "Effect of dry needling on trapezius trigger points in heavy smartphone users"
const RESEARCH_ID = "IPMR-DPT-2026-045"
const CLOSE = [
  { title: "Prevalence of text neck among students in Peshawar", score: 23 },
  { title: "Ischemic compression for trapezius trigger points", score: 19 },
]
const STEPS = [
  {
    title: "Write your title",
    text: "Add a few keywords and an abstract if you have them. You can test as many titles as you like.",
  },
  {
    title: "See what is close to it",
    text: "Research Hub compares it with every thesis on record: the exact title, the wording and the meaning.",
  },
  {
    title: "Your supervisor approves it",
    text: "They see the same report you saw. Approval gives your research its permanent Research ID.",
  },
  {
    title: "It joins the library",
    text: "The next student who has your idea finds your thesis first.",
  },
]
/** When the second, third and fourth steps begin on the timeline below. */
const STEP_STARTS = [1, 2.05, 3.1]
/** Neighbours on the shelf: width in px, height in percent, cloth. */
const LEFT = [
  [30, 82, "ink"],
  [40, 94, "paper"],
  [24, 74, "brass"],
  [44, 88, "wine"],
  [34, 97, "paper"],
] as const
const RIGHT = [
  [38, 90, "paper"],
  [26, 78, "ink"],
  [42, 96, "wine"],
  [32, 84, "paper"],
  [28, 92, "brass"],
] as const

const Neighbours = ({ books }: { books: typeof LEFT | typeof RIGHT }) => (
  <div className="front-stage__side">
    {books.map(([w, h, cloth], i) => (
      <span
        key={i}
        className={`front-book front-book--blank front-book--${cloth}`}
        style={{ width: w, height: `${h}%` }}
      />
    ))}
  </div>
)

/**
 * One thesis from idea to shelf. The scene stays on screen while the page scrolls and the
 * scroll moves the book: its title is set in foil, close titles come out, the Research ID is
 * stamped, and it turns to its spine and takes its place. Without motion it is a plain list.
 */
export function HomeStory() {
  const root = useRef<HTMLElement>(null)
  const [step, setStep] = useState<number | null>(null)

  useMotion(root, (el) => {
    el.classList.add("is-live")
    setStep(0)
    const $ = gsap.utils.selector(el)
    const book = $(".front-bk")[0] as HTMLElement
    const gap = $(".front-stage__gap")[0] as HTMLElement
    const spine = $(".front-bk__spine")[0] as HTMLElement
    const shelf = $(".front-stage__shelf")[0] as HTMLElement
    const slips = $(".front-slip, .front-verdict")
    const [left, right] = $(".front-stage__side") as [HTMLElement, HTMLElement]
    /** The scale at which the book's spine fills the gap on the shelf. */
    const fit = () => gap.offsetWidth / spine.offsetWidth

    // `rotation` and `scale` too: GSAP misreads them from the CSS 3D transform.
    gsap.set(book, { rotation: 0, scale: 1, rotationY: 38, rotationX: 5 })
    const tl = gsap.timeline({
      defaults: { ease: "power2.inOut" },
      scrollTrigger: {
        trigger: el,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.6,
        invalidateOnRefresh: true,
        onUpdate: (self) =>
          setStep(
            STEP_STARTS.filter((t) => self.progress * tl.duration() >= t).length
          ),
      },
    })
    // Every start value is written out: `from` would read a half-played scene after a resize.
    tl.fromTo(
      $(".front-bk__title span"),
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, stagger: 0.05, duration: 0.2, ease: "power1.out" }
    )
      .to(book, { rotationY: 20, duration: 0.9 }, 0)
      // Close titles come out from behind the cover.
      .to(
        book,
        {
          xPercent: () => (window.innerWidth > 900 ? -34 : -62),
          rotationY: 30,
          duration: 0.5,
        },
        1
      )
      .fromTo(
        slips,
        { xPercent: -70, opacity: 0 },
        { xPercent: 0, opacity: 1, stagger: 0.12, duration: 0.4 },
        1.1
      )
      // Approval: the slips leave and the Research ID is stamped.
      .fromTo(
        slips,
        { xPercent: 0, opacity: 1 },
        {
          xPercent: 30,
          opacity: 0,
          stagger: 0.04,
          duration: 0.3,
          immediateRender: false,
        },
        2.05
      )
      .to(book, { xPercent: 0, rotationY: 14, duration: 0.45 }, 2.1)
      .fromTo(
        $(".front-bk__id"),
        { scale: 2.4, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.25, ease: "power4.in" },
        2.5
      )
      .to(book, { scale: 0.96, duration: 0.05, ease: "none" }, 2.75)
      .to(book, { scale: 1, duration: 0.15, ease: "power2.out" }, 2.8)
      // It turns to its spine and slides into the gap.
      .fromTo(
        shelf,
        { yPercent: 160 },
        { yPercent: 0, duration: 0.5, ease: "power2.out" },
        3.1
      )
      .to(
        book,
        {
          rotationY: 90,
          rotationX: 0,
          scale: fit,
          z: () => (-book.offsetWidth / 2) * fit(),
          duration: 0.6,
        },
        3.1
      )
      .to(
        book,
        {
          y: () =>
            shelf.offsetTop +
            shelf.clientHeight -
            (book.offsetTop + book.offsetHeight / 2) -
            (book.offsetHeight / 2) * fit(),
          duration: 0.5,
        },
        3.4
      )
      .fromTo(left, { x: -26 }, { x: 0, duration: 0.3 }, 3.55)
      .fromTo(right, { x: 26 }, { x: 0, duration: 0.3 }, 3.55)
      .to({}, { duration: 0.4 })
    return () => {
      el.classList.remove("is-live")
      setStep(null)
    }
  })

  return (
    <section ref={root} className="front-story" aria-labelledby="front-story">
      <div className="front-story__view">
        <div className="front-story__copy">
          <h2 id="front-story">How a title gets its place</h2>
          <ol>
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                data-state={
                  step === null ? undefined : i === step ? "now" : "other"
                }
              >
                <h3>{s.title}</h3>
                <div>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="front-stage" aria-hidden="true">
          <div className="front-stage__shelf">
            <Neighbours books={LEFT} />
            <span className="front-stage__gap" />
            <Neighbours books={RIGHT} />
          </div>
          <div className="front-bk">
            <div className="front-bk__back" />
            <div className="front-bk__pages" />
            <div className="front-bk__top" />
            <div className="front-bk__spine">
              <span>{TITLE}</span>
            </div>
            <div className="front-bk__cover">
              <span className="front-bk__org">Khyber Medical University</span>
              <span className="front-bk__title">
                {TITLE.split(" ").map((w, i) => (
                  <span key={i}>{w} </span>
                ))}
              </span>
              <span className="front-bk__id">{RESEARCH_ID}</span>
            </div>
          </div>
          <div className="front-slips">
            {CLOSE.map((c) => (
              <div key={c.title} className="front-slip">
                <span className="rh-thesis">{c.title}</span>
                <b className="tnum">{c.score}%</b>
              </div>
            ))}
            <div className="front-verdict">
              <SimilarityBadge score={23} />
            </div>
          </div>
          <small className="front-stage__note">Example title</small>
        </div>
      </div>
    </section>
  )
}
