/** The seeded E2E institute and its people (scripts/seed-e2e.ts). Passwords come from E2E_PASSWORD. */
export const E2E = {
  instituteId: "ins_e2e",
  instituteCode: "E2E",
  programId: "prg_e2e_tst",
  programCode: "TST",
  admin: { name: "E2E Admin", email: "e2e-admin@example.com" },
  supervisor: {
    name: "Dr. E2E Supervisor",
    email: "e2e-supervisor@example.com",
  },
  students: [
    { name: "E2E Student One", email: "e2e-student-1@example.com" },
    { name: "E2E Student Two", email: "e2e-student-2@example.com" },
  ],
  kmu: { name: "E2E KMU Admin", email: "e2e-kmu@example.com" },
} as const

/** A seeded archive record the title journey writes close to. */
export const NEAR_ARCHIVE_TITLE =
  "Effect of Kinesio Taping on Knee Pain in Female Athletes With Patellofemoral Pain Syndrome"
