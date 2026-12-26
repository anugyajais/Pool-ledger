# PoolLedger

MERN app that imports bank CSV rows and UPI messages, finds duplicates, and splits shared expenses. The scope, rules, schema, API and tasks are in `docs/PLAN.md`. Read the relevant section before starting a task.

## Working style
- This is a hiring assessment. Anugya must be able to explain every line, so prefer simple code, and explain the approach before writing it.
- Do not add Co-Authored-By lines to commits. AI use is described in the README and `docs/AI_LOG.md`.
- Do one task from the plan at a time. Do not add features that are outside the scope table.
- Never edit an existing test just to make it pass. If a test looks wrong, say so.

## Commands
- `npm run db`: local MongoDB. `npm run dev`: API on 4000 and web on 5173.
- `npm test`, `npm run lint`, `npm run build`

## Structure
- `server/src/pipeline`: pure functions only. No database, no Express.
- Requests go `routes` -> `controllers` -> `services` -> `models`. Business rules live in services.
- Validate every request with Zod. Throw `AppError` for expected failures. Express 5 passes async errors to the error handler.
- `client/src/lib/api.js` is the only place that calls `fetch`.

## Rules
- Money is whole paise. Name the field `...Paise`. Format as rupees only in the client.
- Dates of payments are `YYYY-MM-DD` strings.
- Every transaction query filters by `ownerId`. Every group route checks membership. Return 404 for things the user may not see.
- Login uses a JWT in an httpOnly, SameSite=Lax cookie. Never put it in localStorage.
- Never log or store raw messages, account numbers or passwords. Sample data must be made up.
