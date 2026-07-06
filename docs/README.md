# JobFlow — Distributed Job Scheduling Platform

https://github.com/aravindh1602/jobflow

A mini "Temporal-style" job scheduler: users organize work into Organizations → Projects → Queues,
submit Jobs, and one or more Worker processes pick them up, execute them, retry on failure, and
report results back live to a dashboard.

## 1. Prerequisites
- Node.js 18+
- MySQL 8+ (or MariaDB)

## 2. Setup

```bash
npm install
cp .env.example .env      # then edit .env with your MySQL credentials
```

Create the database and tables:

```bash
mysql -u root -p < server/sql/schema.sql
mysql -u root -p < server/sql/seed.sql   # optional demo data
```

## 3. Run

Start the API + dashboard server:
```bash
npm run dev        # nodemon, auto-restarts
# or
npm start
```
Visit http://localhost:5000

Start one or more workers (in separate terminals, to see distribution in action):
```bash
npm run worker
npm run worker
```

## 4. Run tests
```bash
npm test
```
(`tests/integration/auth.test.js` needs a real MySQL connection configured in `.env`.)

## 5. How it fits together
- `server/services/scheduler.service.js` — a cron tick that promotes due jobs (`pending` → `queued`)
  and reclaims jobs abandoned by crashed workers.
- `server/services/dispatcher.service.js` — decides how many jobs a queue can run right now based on
  its `concurrency_limit`, and atomically claims that many for the calling worker.
- `worker/workerService.js` — polls the dispatcher, executes the matching handler in `worker/handlers/`,
  and reports success/failure (with exponential-backoff retries) back to the database.
- Socket.io pushes `job:created` / scheduler events to the dashboard; the dashboard also polls every
  3s as a fallback, since workers write directly to the DB from a separate process.

## 6. Documentation

Full project documentation lives in [`docs/`](./docs):

| Document | Contents |
|---|---|
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | Component diagram, request lifecycle sequence diagram, why workers are a separate process |
| [`docs/ER_DIAGRAM.md`](./docs/ER_DIAGRAM.md) | Entity relationship diagram and schema notes |
| [`docs/API.md`](./docs/API.md) | Full REST API reference (every endpoint, request/response shapes, status codes) |
| [`docs/DESIGN_DECISIONS.md`](./docs/DESIGN_DECISIONS.md) | The 7 major trade-offs made and why, with alternatives considered |
| [`docs/TESTING.md`](./docs/TESTING.md) | Test layout, what's covered, how to run unit vs integration tests |

## 7. Demo login
If you ran `seed.sql`: **ada@example.com** / **Password123!**

