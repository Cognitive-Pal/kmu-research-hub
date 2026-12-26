# Pilot checklist

The pilot starts at IPMR, then PIC. Tick each line before moving on. How-to details are in `docs/runbook.md`.

## Before go-live at IPMR

- [ ] Production is set up (plan 07 task 5): Supabase Pro plan (no pausing, daily backups), Workers Paid plan (password checks need the CPU time), Storage buckets, Hyperdrive, secrets, domain, Turnstile widget, `OPS_EMAIL`.
- [ ] The first KMU admin has their email and password from us, handed over in person.
- [ ] Programs and their codes confirmed by KMU (spec open questions 3 and 6) and written into `pilot.json`.
- [ ] `bun scripts/seed-pilot.ts --file pilot.json` run on production; the IPMR focal person signed in with the password KMU gave them and finished the setup checklist.
- [ ] IPMR faculty told to register at `/register` ("I am faculty"); the IPMR admin has checked each one on the Supervisors page.
- [ ] A sample of IPMR's archive imported and checked in the library: titles, years, supervisors, PDFs open.
- [ ] Meaning layer calibrated with Prof. Sajida's 50 title pairs (`scripts/calibrate-meaning.ts`); the R1 and R2 limits on the rules page match the result, with a note.
- [ ] Emails checked in Gmail, not spam: password reset, institute admin invitation, supervision request.
- [ ] Backups: the `backup` workflow ran once by hand, and one dump was restored into a scratch branch with matching counts.
- [ ] IPMR admins trained: checking new faculty, deactivating an account, reading the setup checklist, undoing an import.
- [ ] The institute goes live from its setup page.

## Launch day

- [ ] Register 5 real students together, on their own phones, in the room.
- [ ] Each sends a title; watch the similarity result with them and note any surprise.
- [ ] Watch their supervisors confirm them on the first requests, and approve or ask for changes.
- [ ] No failed jobs (runbook, "A job failed"), no dead-letter alert emails, no errors in the Worker logs.

## First two weeks

- [ ] Weekly: compare the similarity results with the supervisors' judgement on the titles they reviewed. Write down every title where the band was wrong.
- [ ] Tune the limits on the rules page only with a note explaining the change.
- [ ] Weekly: check failed jobs, Resend bounces and the nightly backup runs.
- [ ] Collect the support cases that needed SQL (unlocking student details, hiding records) and decide which need a screen.

## Then PIC

- [ ] Repeat "Before go-live" for PIC: programs, focal person, faculty, archive sample, training.
- [ ] Repeat "Launch day" with PIC students and supervisors.
