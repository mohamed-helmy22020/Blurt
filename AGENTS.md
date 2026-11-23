## Agent skills

### Issue tracker

Issues are tracked in this repo's GitHub Issues via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Using the default five triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` at the repo root and `docs/adr/`. See `docs/agents/domain.md`.

### Source file size

Keep every source file small and single-purpose (120 lines target, 200 line ceiling). See `docs/agents/file-size.md`.

### Server architecture

The server is layered: `models/` (data), `services/` (business logic), `controllers/` (HTTP), `routes/` (wiring), with `app.ts` mounting the API. See `docs/agents/server-architecture.md`.
