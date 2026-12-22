import { useNavigate } from "@tanstack/react-router"
import { Tabs } from "@/components/rh"

/** Students and faculty register on separate pages; this switches between them. */
export function RegisterAs({ current }: { current: "student" | "faculty" }) {
  const navigate = useNavigate()
  return (
    <Tabs
      className="auth-as"
      items={[
        { id: "student", label: "I am a student" },
        { id: "faculty", label: "I am faculty" },
      ]}
      active={current}
      onChange={(id) =>
        void navigate({
          to: id === "faculty" ? "/register/faculty" : "/register",
        })
      }
    />
  )
}
