import { defineConfig } from "@neon/config/v1"

// Neon services for the Research Hub (spec D10: Neon for database, auth and files).
// Branches stay permanent: `production` and `dev` are long-lived, so no TTL policy.
export default defineConfig({
  auth: true,
  buckets: {
    theses: { access: "private" },
  },
})
