import { Link } from "@tanstack/react-router"
import { Wordmark } from "@/components/rh"

export function HomeFooter() {
  return (
    <footer className="front-foot">
      <div className="front-wrap front-foot__grid">
        <div>
          <Wordmark />
          <small>
            The research registry of Khyber Medical University, Peshawar.
          </small>
        </div>
        <nav aria-label="Footer">
          <Link to="/library">Library</Link>
          <Link to="/people">People</Link>
          <Link to="/register">Register</Link>
          <Link to="/sign-in">Sign in</Link>
          <Link to="/institutes/request">Request to join</Link>
        </nav>
      </div>
    </footer>
  )
}
