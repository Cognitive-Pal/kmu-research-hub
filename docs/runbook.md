# Research Hub runbook

How to run, repair and support the Research Hub in production. Commands run from the repo root with Bun. "Production" is the Neon `production` branch and the `kmu-research-hub` Worker; "preview" is the Neon `dev` branch and the `kmu-research-hub-preview` Worker.

## Deploy and roll back

- **Preview:** every push to `main` runs the `ci` workflow, which tests, migrates the Neon `dev` branch and deploys preview. The `e2e` workflow then runs the Playwright suite against preview. By hand: `DATABASE_URL=<dev unpooled URL> bun scripts/migrate.ts && bun run deploy:preview`.
- **Production:** GitHub → Actions → `deploy-production` → Run workflow on `main`, type `DEPLOY`. It refuses a commit that `ci` has not passed, migrates production, then deploys.
- **Roll back the Worker:** `bunx wrangler deployments list`, then `bunx wrangler rollback <version-id>` (preview: add `--env preview`). This rolls back code only, never the database.
- **Migrations are forward-only.** Make every change additive (expand), deploy, and remove the old column or table in a later release (contract), so the previous Worker version still works after a rollback.

## Migrations

- Locally: `bun run db:migrate`. Against a Neon branch: `DATABASE_URL=<unpooled URL> bun scripts/migrate.ts`. Use the unpooled (direct) URL.
- The deploy workflow migrates production for you. Run it by hand only to repair a failed deploy.

## Secrets

Set Worker secrets with `bunx wrangler secret put <NAME>` (production) or `... --env preview`. GitHub secrets live in the `production` and `preview` environments.

| Secret                                       | Where                  | What rotating it does                                                                                                                                        |
| -------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NEON_AUTH_COOKIE_SECRET`                    | Worker                 | Signs everyone out.                                                                                                                                          |
| `AUTH_SERVICE_PASSWORD`                      | Worker, `.env.local`   | Change the service account's password in Neon Auth first, then the secret.                                                                                   |
| `TOKEN_PEPPER`                               | Worker                 | Every open invitation and change link stops working. Resend open invitations afterwards (support cases below).                                               |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Worker                 | Create a new key for the branch in the Neon Console, set both, deploy, then delete the old key.                                                              |
| `RESEND_API_KEY`                             | Worker, Neon Auth SMTP | Create a new sending-only key in Resend, set it in both places, then revoke the old one.                                                                     |
| `TURNSTILE_SECRET`                           | Worker                 | Rotate in the Cloudflare dashboard (Turnstile → widget → Rotate secret), then set it.                                                                        |
| `NEON_PROD_DATABASE_URL`                     | GitHub (`production`)  | Reset the role's password in the Neon Console, then update this and the Hyperdrive config: `bunx wrangler hyperdrive update <id> --connection-string=<url>`. |
| `NEON_STORAGE_KEY_ID`, `NEON_STORAGE_SECRET` | GitHub (`production`)  | Used only by the backup workflow. Rotate like the Worker's storage key.                                                                                      |
| `CLOUDFLARE_API_TOKEN`                       | GitHub                 | Create a new token (Workers Scripts edit, Hyperdrive read), update it, then delete the old one.                                                              |

## Backups and restore

- Neon point-in-time restore (at least 7 days on the paid plan) is the first line: Neon Console → `production` → Restore, or branch from a timestamp to look before restoring.
- The `backup` workflow dumps production every night at 01:30 Pakistan time into the `backups` bucket under `db/kmu-<date>.dump`, and keeps 30 days. It leaves out `neon_auth`, which point-in-time restore covers.
- **Restore a dump** into a new Neon branch (or any Postgres 18 with pgvector). `pg_dump` and `pg_restore` must be version 18, so use the image:

  ```bash
  aws s3 cp s3://backups/db/kmu-<date>.dump . --endpoint-url "$AWS_ENDPOINT_URL_S3"
  podman run --rm --network host -v "$PWD:/out:Z" docker.io/library/postgres:18 \
    pg_restore --no-owner --no-privileges --exit-on-error -d "<branch URL>" /out/kmu-<date>.dump
  ```

  `--no-privileges` skips Neon's own role grants (`neon_superuser`, `cloud_admin`), which do not exist outside Neon. Then compare counts with production:

  ```sql
  select (select count(*) from research) research, (select count(*) from students) students,
         (select count(*) from similarity_checks) checks, (select count(*) from audit_log) audit;
  ```

- **Tested on 2026-12-07** with the Neon `dev` branch as the source (production did not exist yet): dump with `pg_dump --format=custom --no-owner --exclude-schema=neon_auth`, restore into a fresh local database. Restore exited 0; counts matched (23 research, 2 students, 14 checks, 8 audit rows); the append-only triggers came back (`delete from audit_log` was refused). Repeat this against production once it exists.

## Add a KMU admin

- First admin on a new environment: `DATABASE_URL=<unpooled URL> bun scripts/bootstrap-kmu-admin.ts --name "Full Name" --email person@example.com`. It prints a sign-in slip once; hand it over in person. Add `--another` when a KMU admin already exists.
- Later admins: run the same script with `--another`. There is no screen for inviting KMU admins yet (`inviteAccount` supports it, but no page calls it for KMU).

## Pilot institutes

`bun scripts/seed-pilot.ts --file pilot.json` adds IPMR and PIC in setup with their programs and invites each focal person. Copy `scripts/pilot.example.json`, fill in the confirmed programs and the focal people, and keep the real file out of git. Running it again adds only what is missing. The invitation emails leave within an hour, when the Worker's hourly cron drains the outbox.

## Interest and skill catalogue

People pick research interests and skills from the `tags` table. Interests come from MeSH, skills from ESCO. Load them once per environment (local, Neon dev, production), after the migration:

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
- **Student mistyped their enrollment or registration number after a supervisor confirmed them:** there is no screen for this yet. The details lock at the first confirmation, so unlock them in the Neon SQL editor and record why:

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

- **Hide an archive record** (wrong, duplicate, or withdrawn by request): no screen yet. In the Neon SQL editor, `update research set hidden = true, updated_at = now() where research_code = '<Research ID>';` plus an audit row as above with action `research.hidden`. The library and the record page stop showing it at once. Set `hidden = false` to bring it back.
- **Undo an archive import:** institute admin → Archive → the import → **Undo import**, within 24 hours of the import.
- **A job failed** (email, embedding, PDF): KMU area → **Failed automatic tasks** lists them with **Retry**. The cron retries a failed job every hour, on the hour. After 8 failed attempts it stops. Preview has no cron: nothing is retried there unless someone presses **Retry**, and reminders, invitation expiry and alerts do not run. `OPS_EMAIL` then gets an alert, as it does for dead-lettered queue messages (at most one an hour, with the count).
- **Someone reports a message from the people directory:** the forwarded email carries a reference (`msg_…`). Run `select sender_name, sender_email, ip_hash, created_at from contact_messages where id = '<reference>';`. The message text is not stored, so keep the forwarded email. Records are deleted after 90 days.

## Logs and dashboards

- **Worker logs:** live with `bunx wrangler tail` (preview: `--env preview`); history in Cloudflare → Workers → `kmu-research-hub` → Logs (observability is on). Errors are logged with the `[error]` prefix.
- **Cloudflare:** Workers (errors, CPU time, requests), Queues (`kmu-jobs` backlog and the `kmu-jobs-dlq` dead-letter queue), Hyperdrive (connection errors), Turnstile (solve rate).
- **Neon:** `production` branch Monitoring (compute, connections, storage), Auth (sign-ins, email delivery), Object Storage (bucket size), and the Backups/restore window.
- **Resend:** delivery, bounces and spam reports for the sending domain.
- **GitHub Actions:** a red `backup` run means last night has no dump. Re-run it by hand.
