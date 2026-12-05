# Spike: Neon on Cloudflare Workers

Date run: 2026-11-29. Plan 01, Task 1.

Goal: prove the four things the architecture depends on (spec D10: Neon for database, auth and files) work from a Cloudflare Worker, before any app code exists.

## Setup

- Neon project `kmu-research-hub` (`damp-cloud-25385559`), region `aws-ap-southeast-1`, branches `production` (default, empty) and `dev` (`br-red-fog-bi3mdtm9`).
- Services are declared in `neon.ts` (Managed Auth and a private `theses` bucket) and applied with `neon checkout dev --create` and `neon deploy`. `neon env pull` writes the branch variables into `.env.local` and keeps any other keys already there.
- Auth on `dev`: email and password on. Verification email at sign-up was on during the run, then switched off on 29 Nov when students stopped verifying their email (spec D12). "Require verification before sign-in" is off.
- Service account: `svc-admin@kmu-research-hub.invalid`, made through the Auth API `sign-up/email` (the sign-up email was switched off for that one call) and given the `admin` role with `neon neon-auth user set-role`. Its credentials are kept in `.env.local` only.
- Hyperdrive config `kmu-spike` (`584134160eef43f5a971f9c60672e42b`) pointing at the `dev` unpooled connection string.

## Results

Local is `wrangler dev --remote`. Deployed is `https://neon-on-workers-spike.iam-abdulrehman-dev.workers.dev`. Both runs returned the same values.

| Check                                                                                 | Local | Deployed | Observed value                                           |
| ------------------------------------------------------------------------------------- | ----- | -------- | -------------------------------------------------------- |
| `/db` extensions through Hyperdrive                                                   | pass  | pass     | `pg_trgm` 1.6, `unaccent` 1.1, `vector` 0.8.7            |
| `/ai` `@cf/baai/bge-m3`                                                               | pass  | pass     | `dims: 1024`. Output has both `data` and `response` keys |
| `/storage` put / get / body                                                           | pass  | pass     | 200 / 200 / `%PDF-1.4 spike`                             |
| `/storage` presigned GET                                                              | pass  | pass     | 200                                                      |
| `/storage` 20 MB put                                                                  | pass  | pass     | 200                                                      |
| `/storage` delete                                                                     | pass  | pass     | 204                                                      |
| `/auth` service sign-in                                                               | pass  | pass     | `ok`                                                     |
| `/auth` admin namespace on the SDK                                                    | pass  | pass     | `hasAdminNamespace: true`                                |
| `/auth` `createUser`, `setUserPassword`, `banUser`, `unbanUser`, `revokeUserSessions` | pass  | pass     | user id, then `ok` for each                              |
| `/auth` new user signs in, then `changePassword`                                      | pass  | pass     | `ok`, `ok`                                               |
| `/auth` session has `emailVerified`                                                   | pass  | pass     | `true`                                                   |
| `/auth` `sendVerificationEmail`, password reset methods exist                         | pass  | pass     | `true`, `true`                                           |
| `/auth` self sign-up                                                                  | pass  | pass     | `ok`, `signUpGivesSession: true`                         |

## Decisions

- Admin calls use the SDK's `admin` namespace (primary path). The REST fallback is not needed.
- First sign-in uses `changePassword` (primary path).
- The embedder reads `data`. The Task 9 adapter accepts both keys anyway.
- Storage meets D10 from Workers, including 20 MB PDFs.
- Sign-up returns a session straight away. Registration step 1 can continue to the academic step without a sign-in detour. Plan 02 still handles both cases.

## Differences from the plan

- **Postgres 18, not 17.** The project was created with 18. `pgvector` 0.8.7 is available. The local Postgres image in Task 2 should use pg18 so local and Neon match.
- **No email verification for students** (spec D12, decided 29 Nov). For the record: Neon refuses the link verification method with its shared email provider (`INVALID_EMAIL_VERIFICATION_METHOD`); only one-time codes work until our own provider is set up.
- **`@cloudflare/workers-types` is now on major version 5.** `^4.20261101.0` does not resolve; the spike used `^5.20261101.0`.
- **The Auth and the bucket live on `dev` only.** `production` gets them in plan 07 with `neon deploy` on that branch.
