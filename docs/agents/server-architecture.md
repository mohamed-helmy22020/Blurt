# Server architecture

The server is layered. Keep new code in the layer that owns the concern, and keep dependencies pointing downward only.

## Layers

- `server/src/models/` — domain records, repository interfaces, and persistence adapters (in-memory and Mongo). No HTTP or business logic.
- `server/src/services/` — business logic. Depends on `models/`, never on Express.
- `server/src/controllers/` — HTTP schemas, request handlers, auth middleware, response helpers, and rate limiters. Depends on `services/` and `models/`.
- `server/src/routes/` — thin composition only. Constructs services and mounts controllers at paths. No handler bodies.
- `server/src/app.ts` — middleware, health routes, and one call to `createApiRouter`. No domain logic.

Cross-cutting code stays where it is: `config/`, `observability/`, and `mail/`.

## Rules for future changes

- Add endpoints in a controller, then wire them in `routes/`. Do not put handlers in `routes/` or `app.ts`.
- Add business rules (token rotation, session caps, change emission) in a service, not a controller.
- Add storage details in a model adapter, behind its repository interface.
- Import repository interfaces from `models/*/repository.ts`; import in-memory implementations only in tests and `app.ts` defaults.
- Keep each file small: 120-line target, 200-line ceiling. See `file-size.md`.
