import { Button } from "@/components/rh"

/** The invitation for institutes that are not on Research Hub yet. */
export function HomeJoin() {
  return (
    <section className="front-sec front-sec--join" aria-labelledby="front-join">
      <div className="front-wrap">
        <div className="front-join front-reveal">
          <div>
            <h2 id="front-join">Is your institute part of KMU?</h2>
            <p>
              Ask to join Research Hub. The KMU admin reviews each request. Live
              now at IPMR and PIC.
            </p>
          </div>
          <div className="front-join__actions">
            <Button
              variant="primary"
              size="lg"
              link={{ to: "/institutes/request" }}
            >
              Request to join
            </Button>
            <Button
              size="lg"
              link={{ to: "/library" }}
              className="front-hide-sm"
            >
              Browse the library
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
