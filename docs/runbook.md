# Research Hub runbook

How to run, repair and support the Research Hub in production. Commands run from the repo root with Bun. "Production" is the Supabase project `kmu-research-hub-prod` (`yexauwmrgywygyhhihhq`), the `theses` R2 bucket and the `kmu-research-hub` Worker. It is the only deployed environment: there is no preview.

## Deploy and roll back

- **CI:** every push to `main` runs the `ci` workflow (tests and bundle check). It deploys nothing. Run the Playwright suite locally (AGENTS.md).
- **Production:** GitHub → Actions → `deploy-production` → Run workflow on `main`, type `DEPLOY`. It refuses a commit that `ci` has not passed, migrates production, then deploys.
- **Roll back the Worker:** `bunx wrangler deployments list`, then `bunx wrangler rollback <version-id>`. This rolls back code only, never the database.
- **Migrations are forward-only.** Make every change additive (expand), deploy, and remove the old column or table in a later release (contract), so the previous Worker version still works after a rollback.

## Migrations

- Locally: `bun run db:migrate`. Against Supabase: `DATABASE_URL=<session pooler URL> bun scripts/migrate.ts`. Use the session pooler (port 5432), not the transaction pooler (6543).
- The deploy workflow migrates production for you. Run it by hand only to repair a failed deploy.

## Secrets

Set Worker secrets with `bunx wrangler secret put <NAME>`. GitHub secrets live in the `production` environment.

| Secret                                       | Where                 | What rotating it does                                                                                                                                                    |
| -------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SUPABASE_SECRET_KEY`                        | Worker, `.env`        | Project Settings → API Keys → create a new secret key, set it, deploy, then delete the old one. Signs nobody out.                                                        |
| `TOKEN_PEPPER`                               | Worker                | Every open invitation and change link stops working. Resend open invitations afterwards (support cases below).                                                           |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Worker                | Cloudflare → R2 → Manage API tokens → a new token with Object Read & Write on that environment's `theses` bucket. Set both, deploy, then delete the old token.           |
| `RESEND_API_KEY`                             | Worker                | Create a new sending-only key in Resend, set it, then revoke the old one.                                                                                                |
| `TURNSTILE_SECRET`                           | Worker                | Rotate in the Cloudflare dashboard (Turnstile → widget → Rotate secret), then set it.                                                                                    |
| `PROD_DATABASE_URL`                          | GitHub                | Reset the database password (Project Settings → Database), then update this and the Hyperdrive config: `bunx wrangler hyperdrive update <id> --connection-string=<url>`. |
| `R2_BACKUP_KEY_ID`, `R2_BACKUP_SECRET`       | GitHub (`production`) | Used only by the backup workflow: an R2 token with Object Read & Write on the `backups` bucket. Rotate like the Worker's storage token.                                  |
| `CLOUDFLARE_API_TOKEN`                       | GitHub                | Create a new token (Workers Scripts edit, Hyperdrive read), update it, then delete the old one.                                                                          |

The Supabase project URL and publishable key are not secrets: both are vars in `wrangler.jsonc`. Project: `yexauwmrgywygyhhihhq` (`ap-south-1`, Postgres 17).

## Set up a Supabase project

Once, in the Supabase dashboard (links go straight to the production project):

1. New project in the region closest to Pakistan (Mumbai, `ap-south-1`). Supabase runs Postgres 17 while local Postgres is 18, so keep migrations to features both have (checked on 2026-12-22: every migration and DB test passes on 17). Save the database password.
2. **Turn off the Data API** ([Integrations → Data API](https://supabase.com/dashboard/project/yexauwmrgywygyhhihhq/integrations/data_api/overview)). We never use it, and our tables have no row-level security; migration `0023` also revokes the `anon` and `authenticated` roles as a second guard.
3. [Authentication → Sign In / Providers](https://supabase.com/dashboard/project/yexauwmrgywygyhhihhq/auth/providers) → Email: on; **Confirm email: off** (accounts are made by admins or by the register form, spec D12). Turn off "Allow new users to sign up": the app makes accounts through the admin API, which ignores that switch.
4. [Authentication → URL Configuration](https://supabase.com/dashboard/project/yexauwmrgywygyhhihhq/auth/url-configuration): Site URL = the Worker's `APP_ORIGIN`; add `<APP_ORIGIN>/reset-password` to the redirect URLs.
5. Emails: nothing to set. Supabase sends no email; the app makes reset tokens through the admin API and mails the link through Resend, so Supabase templates and SMTP stay unused.
6. Database login: the app and migrations use our own role `kmu`, not `postgres`. It owns every table we make. It was created once with `create role kmu login password '<SCRAM verifier>'`, `grant usage, create on schema public to kmu` and `grant create on database postgres to kmu`, after creating the `pg_trgm`, `unaccent` and `vector` extensions as `postgres`. Its URL is `postgresql://kmu.<ref>:<password>@aws-1-ap-south-1.pooler.supabase.com:5432/postgres` (session pooler); keep it in `.env.supabase` (git-ignored) and the `PROD_DATABASE_URL` GitHub secret. To change the password, run `alter role kmu password '<new SCRAM verifier>'` in the SQL editor, then update both and the Hyperdrive config. Secret key: [Settings → API Keys](https://supabase.com/dashboard/project/yexauwmrgywygyhhihhq/settings/api-keys) → "Publishable and secret API keys" tab → the `default` secret key (`sb_secret_...`).
7. Hyperdrive: `bunx wrangler hyperdrive create kmu-supabase-prod --caching-disabled --connection-string=<session pooler URL, port 5432>` and put the id in `wrangler.jsonc`. The direct host is IPv6 only.
8. Migrate: `DATABASE_URL=<session pooler URL> bun scripts/migrate.ts`, then load tags and the first KMU admin (below).
9. Worker secrets: `SUPABASE_SECRET_KEY`, the R2 keys, `TOKEN_PEPPER`, `TURNSTILE_SECRET`, `RESEND_API_KEY`. Put `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `wrangler.jsonc`.

R2: one private bucket `theses`, plus `backups`. `AWS_ENDPOINT_URL_S3` is `https://<account id>.r2.cloudflarestorage.com`, `AWS_REGION` is `auto`.

**Free plan:** a project with no requests for 7 days is paused, which takes the environment down until someone restores it in the dashboard. The hourly cron keeps it awake. Move production to Pro before the pilot goes live (pilot checklist).

## Backups and restore

- The free plan keeps no Supabase backups. The `backup` workflow is the only one: it dumps production every night at 01:30 Pakistan time into the R2 `backups` bucket under `db/kmu-<date>.dump`, and keeps 30 days. It dumps `public`, `drizzle` (the migration log) and `auth` (Supabase Auth's accounts and password hashes). On Pro, daily backups and point-in-time restore come first.
- **Restore a dump** into a new Supabase project (or any Postgres 18 with pgvector). `pg_dump` and `pg_restore` must be version 18, so use the image. Restore our schemas, then the auth rows into the tables the new project already has:

  ```bash
  aws s3 cp s3://backups/db/kmu-<date>.dump . --endpoint-url "$AWS_ENDPOINT_URL_S3"
  podman run --rm --network host -v "$PWD:/out:Z" docker.io/library/postgres:18 \
    pg_restore --no-owner --no-privileges --exit-on-error -n public -n drizzle -d "<new URL>" /out/kmu-<date>.dump
  podman run --rm --network host -v "$PWD:/out:Z" docker.io/library/postgres:18 \
    pg_restore --data-only --no-owner -n auth -t users -t identities -d "<new URL>" /out/kmu-<date>.dump
  ```

  Sessions are not restored, so everyone signs in again. Then compare counts with production:

  ```sql
  select (select count(*) from research) research, (select count(*) from students) students,
         (select count(*) from similarity_checks) checks, (select count(*) from audit_log) audit,
         (select count(*) from auth.users) accounts;
  ```

- **Not tested yet on Supabase.** The last restore test (2026-12-07) was against Neon. Repeat it once production exists.

## Add a KMU admin

- First admin on a new environment: `DATABASE_URL=<session pooler URL> bun scripts/bootstrap-kmu-admin.ts --name "Full Name" --email person@example.com`. It prints a sign-in slip once; hand it over in person. Add `--another` when a KMU admin already exists.
- Later admins: run the same script with `--another`. There is no screen for inviting KMU admins yet (`inviteAccount` supports it, but no page calls it for KMU).

## Pilot institutes

`bun scripts/seed-pilot.ts --file pilot.json` adds IPMR and PIC in setup with their programs and invites each focal person. Copy `scripts/pilot.example.json`, fill in the confirmed programs and the focal people, and keep the real file out of git. Running it again adds only what is missing. The invitation emails leave within an hour, when the Worker's hourly cron drains the outbox.

## Interest and skill catalogue

People pick research interests and skills from the `tags` table. Interests come from MeSH, skills from ESCO. Load them once per environment (local and production), after the migration:

```bash
DATABASE_URL=<unpooled URL> bun scripts/seed-tags.ts --mesh desc2026.xml --esco <folder>
```

- **MeSH** (public domain): download `desc<year>.gz` from <https://nlmpubs.nlm.nih.gov/projects/mesh/MESH_FILES/xmlmesh/> and unpack it with `gunzip -c desc2026.gz > desc2026.xml`. NLM stopped publishing the older ASCII format (`d<year>.bin`) after 2025.
- **ESCO** (CC BY 4.0): on <https://esco.ec.europa.eu/en/use-esco/download> choose the classification, English, CSV. The link arrives by email. The folder needs `skills_en.csv`, `occupations_en.csv`, `occupationSkillRelations_en.csv` and `researchSkillsCollection_en.csv`. The licence requires the attribution line on `/people`, so keep it there.
- Keep the downloads out of the repo. Pass only `--mesh` or only `--esco` to load one source.
- It is safe to run again, for example with next year's file: tags are matched by their MeSH or ESCO reference and renamed, never duplicated. A name that another tag of the same kind already uses is skipped. Tags missing from the new file stay; a KMU admin retires them. A run also puts back the source name of any MeSH or ESCO tag that a KMU admin renamed.

## Support cases

- **Supervisor lost or never used their slip:** institute admin → Supervisors → the row's **New slip**. The old one-time password stops working.
- **Invitation expired or never arrived:** Supervisors → **Resend** on the row. Check Resend's log for bounces first.
- **Student mistyped their enrollment or registration number after a supervisor confirmed them:** there is no screen for this yet. The details lock at the first confirmation, so unlock them in the Supabase SQL editor and record why:

  ```sql
  begin;
  update students set first_confirmed_at = null, first_confirmed_by = null, updated_at = now()
   where user_id = '<student profile id>';
  insert into audit_log (id, actor_id, action, subject_type, subject_id, institute_id, data, created_at)
  values ('aud_manual_' || extract(epoch from now())::bigint, '<your profile id>', 'student.details_unlocked',
          'profile', '<student profile id>', '<institute id>', '{"reason": "<why>"}', now());
  commit;
  ```

  The student corrects the details in their profile; the next confirmation locks them again.

- **Hide an archive record** (wrong, duplicate, or withdrawn by request): no screen yet. In the Supabase SQL editor, `update research set hidden = true, updated_at = now() where research_code = '<Research ID>';` plus an audit row as above with action `research.hidden`. The library and the record page stop showing it at once. Set `hidden = false` to bring it back.
- **Undo an archive import:** institute admin → Archive → the import → **Undo import**, within 24 hours of the import.
- **A job failed** (email, embedding, PDF): KMU area → **Failed automatic tasks** lists them with **Retry**. The cron retries a failed job every hour, on the hour. After 8 failed attempts it stops. Preview has no cron: nothing is retried there unless someone presses **Retry**, and reminders, invitation expiry and alerts do not run. `OPS_EMAIL` then gets an alert, as it does for dead-lettered queue messages (at most one an hour, with the count).
- **Someone reports a message from the people directory:** the forwarded email carries a reference (`msg_…`). Run `select sender_name, sender_email, ip_hash, created_at from contact_messages where id = '<reference>';`. The message text is not stored, so keep the forwarded email. Records are deleted after 90 days.

## Logs and dashboards

- **Worker logs:** live with `bunx wrangler tail`; history in Cloudflare → Workers → `kmu-research-hub` → Logs (observability is on). Errors are logged with the `[error]` prefix.
- **Cloudflare:** Workers (errors, CPU time, requests), Queues (`kmu-jobs` backlog and the `kmu-jobs-dlq` dead-letter queue), Hyperdrive (connection errors), Turnstile (solve rate).
- **Supabase:** production project Reports (database size against the 500 MB free cap, connections), Authentication → Logs (sign-ins, email delivery), and whether the project is paused.
- **R2:** `theses` bucket size and operations (Cloudflare → R2).
- **Resend:** delivery, bounces and spam reports for the sending domain.
- **GitHub Actions:** a red `backup` run means last night has no dump. Re-run it by hand.
