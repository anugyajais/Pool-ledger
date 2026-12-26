# PoolLedger

Turns messy bank and UPI records into clean, shared expenses and a short list of who pays whom.

> **Status: in development.** The project setup is done. Features are being built in the order listed in [docs/PLAN.md](docs/PLAN.md).

## Run it

You need Node.js 22.22 or newer.

```bash
npm install
npm run setup   # creates server/.env
npm run db      # starts MongoDB, keep this terminal open
```

In a second terminal:

```bash
npm run dev     # then open http://localhost:5173
```

The first `npm run db` downloads MongoDB, so it can take a few minutes. To use MongoDB Atlas or your own server instead, skip that command and set `MONGODB_URI` in `server/.env`.

## Check it

```bash
npm test
npm run lint
npm run build
```

## Technologies

MongoDB with Mongoose, Express 5, React 19 with Vite and Tailwind CSS, Node.js, Zod, Vitest and Supertest.

## AI tools

The scope, project setup, task briefs and most of the tests were prepared with Claude. Work done with the Code0 VS Code extension is recorded in [docs/AI_LOG.md](docs/AI_LOG.md).

<!--
Before submitting, add:
- Problem and features (only what really works)
- Architecture: the pipeline diagram and why each step exists
- Screenshots or demo video
- How Code0 was used: 3 to 5 activities, summarised from docs/AI_LOG.md
- Known limitations and future work
Then remove the status note at the top and this comment.
-->
