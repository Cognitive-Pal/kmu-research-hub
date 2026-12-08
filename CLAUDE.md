# KMU Research Hub

Research registry for Khyber Medical University: students submit research ideas, a duplication check compares them with every thesis KMU has, supervisors approve titles, approved work joins a public library. Pilot at IPMR and PIC.

- Spec (source of truth): `docs/superpowers/specs/2026-11-28-kmu-research-hub-mvp-spec.md`
- Plans (build in order): `docs/superpowers/plans/2026-11-28-00-index.md`
- Design system (visual source of truth): `design/research-hub-ds/` (tokens, CSS, components, screens)
- Status: build starts only after KMU signs off the MVP overview.

Code-level rules (commands, boundaries, invariants) live in `AGENTS.md` once plan 01 creates it. Keep the import line below.

@AGENTS.md

## How agents talk

- Chat replies: caveman ultra mode, always. At session start invoke the `caveman` skill with `ultra`. Short, plain, no filler.
- Code, comments, commit messages, docs and PR text stay in normal, clear English.
- Every clarification question comes with a short, concrete example of a possible answer, so the developer can answer fast.

  Example:

  > Should a declined co-author be able to rejoin the same research?
  > Example: "Yes, if the lead invites them again" or "No, a decline is final."

## How code is written

- Beautiful and readable first: small focused files, one job per file, clear names, no dead code, comments only where the why is not obvious.
- Simplest safe solution wins (`ponytail` skill). If a simpler way keeps the feature's quality and intent, use it.
  - Platform and standard library before a new dependency (WebCrypto, `fetch`, Postgres features).
  - Plain functions before classes and frameworks; no abstraction until the second real use (YAGNI).
  - One clear way to do each thing across the codebase.
- Pure logic in `src/domain/`, SQL only in `src/server/repos/`, thin server functions and routes (see spec section 7.1).
- Test first: failing test, minimal code, passing test, commit.

## Tooling

- Package manager: **Bun only**. `bun install`, `bun add`, `bun run`, `bunx`. Never npm, npx, yarn or pnpm.
- Walkthrough testing after every UI change: always with Vercel `agent-browser` (skill `agent-browser`), never another browser tool. Click through the real flow at 375 px and 1280 px, light and dark, against the matching screen in `design/research-hub-ds/screens/`. Details in `AGENTS.md`.
- Every commit passes `bun run typecheck`, `bun run lint`, `bun run test`, `bun run test:db`.
