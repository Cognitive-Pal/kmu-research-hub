import { MetaList } from "@/components/rh"
import { formatCnic, formatMobile } from "@/domain/students"
import type { CaseFile } from "./supervision.queries"

/** The academic details a supervisor checks against the student card. */
export function StudentDetails({
  student: s,
}: {
  student: CaseFile["student"]
}) {
  return (
    <div className="sv-card">
      <MetaList
        stacked
        items={[
          { label: "Name", value: s.name },
          { label: "Institute", value: s.institute },
          { label: "Program", value: s.program ?? "Not given" },
          { label: "Semester", value: s.semester ?? "Not given" },
          { label: "Batch", value: s.batch ?? "Not given" },
          { label: "Enrollment number", value: s.enrollmentNo ?? "Not given" },
          {
            label: "Registration number",
            value: s.registrationNo ?? "Not given",
          },
          {
            label: "Mobile",
            value: s.mobile ? formatMobile(s.mobile) : "Not given",
          },
          {
            label: "CNIC or B-Form",
            value: s.cnic ? formatCnic(s.cnic) : "Not given",
          },
          { label: "Email", value: s.email },
        ]}
      />
      {s.cardPhotoUrl ? (
        <img
          className="sv-card__photo"
          src={s.cardPhotoUrl}
          alt={`Student card of ${s.name}`}
        />
      ) : (
        <p className="sv-card__none">No student card photo was uploaded.</p>
      )}
    </div>
  )
}
