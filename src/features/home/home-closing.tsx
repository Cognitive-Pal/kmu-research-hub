import { Link } from "@tanstack/react-router"
import { gsap } from "gsap"
import { useRef } from "react"
import { useMotion } from "./motion"

/** The back cover: the foil frame draws itself around the invitation to register. */
export function HomeClosing() {
  const root = useRef<HTMLElement>(null)
  useMotion(root, (el) => {
    const $ = gsap.utils.selector(el)
    gsap
      .timeline({ scrollTrigger: { trigger: el, start: "top 65%" } })
      .from($("rect"), {
        strokeDashoffset: 1,
        duration: 1.6,
        stagger: 0.25,
        ease: "power2.inOut",
      })
      .from(
        $(".front-rise > span"),
        { yPercent: 110, duration: 0.9, stagger: 0.12, ease: "power4.out" },
        0.35
      )
  })
  return (
    <footer ref={root} className="front-closing front-cloth">
      <div className="front-closing__cover">
        <svg aria-hidden="true">
          <rect pathLength={1} width="100%" height="100%" rx="4" />
          <rect pathLength={1} x="8" y="8" className="inner" rx="2" />
        </svg>
        <h2>
          <span className="front-rise">
            <span>There is room</span>
          </span>{" "}
          <span className="front-rise">
            <span>for your title</span>
          </span>
        </h2>
        <Link to="/register" className="front-closing__cta">
          Register your research
        </Link>
      </div>
      <div className="front-closing__foot">
        <span>
          The research registry of Khyber Medical University, Peshawar
        </span>
        <nav aria-label="Footer">
          <Link to="/library">Library</Link>
          <Link to="/people">People</Link>
          <Link to="/sign-in">Sign in</Link>
        </nav>
      </div>
    </footer>
  )
}
