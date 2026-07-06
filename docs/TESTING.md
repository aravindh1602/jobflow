# JobFlow — Testing

## Test layout

| File | Type | Needs MySQL? | Covers |
|---|---|---|---|
| `tests/unit/jwt.test.js` | Unit | No | Token sign/verify round-trip |
| `tests/unit/dispatcher.test.js` | Unit (mocked) | No | Concurrency-limit enforcement, paused queues |
| `tests/unit/jobModel.test.js` | Unit (mocked) | No | Atomic job claiming, retry/backoff, stale-lock reclaim |
| `tests/integration/auth.test.js` | Integration | Yes | Register, duplicate-email rejection, login, wrong password |
| `tests/integration/organization.test.js` | Integration | Yes | Org creation, listing, auth guard, validation, member errors |
| `tests/integration/project-queue-job.test.js` | Integration | Yes | Full org → project → queue → job lifecycle, cancel, pause/resume |

## Why the split

The **unit tests mock the database** entirely (`jest.mock('../../server/config/db', ...)`) so
they run in milliseconds with no setup, and they target the logic that's easiest to get subtly
wrong in a distributed scheduler: what happens when two workers race for the same job, how
retries back off, and how stale locks get reclaimed. These are the functions most worth
protecting with tests, because a bug here causes silent double-execution or a job stuck
forever — the kind of bug that's expensive to debug in production and cheap to catch here.

The **integration tests hit the real Express app with Supertest** and need an actual MySQL
connection, because the things they verify — foreign key constraints, cascading deletes,
JWT middleware actually rejecting bad tokens, validation middleware actually returning 422 —
only mean something against a real database and a real HTTP request/response cycle.

## Running tests

```bash
npm install
npm test
```

Unit tests always run. For the integration tests to pass, `.env` must point at a real MySQL
database with the schema loaded (`mysql -u root -p < server/sql/schema.sql`) — they create
real users/orgs/projects/queues/jobs with unique emails per run, so they're safe to run
repeatedly without manual cleanup.

To run only one type:
```bash
npx jest tests/unit          # fast, no DB needed
npx jest tests/integration   # needs MySQL configured in .env
```

## What isn't covered yet

- The `worker/` process itself (polling loop, handler execution) has no automated tests —
  it's exercised manually by running `npm run worker` and watching jobs move through the
  dashboard. Testing it properly would mean either an in-memory MySQL substitute or spinning
  up a real test database inside the worker's own test suite; this is listed as future work.
- Socket.io event emission is not asserted in tests — it's a nice-to-have for the dashboard,
  not on the critical path, so it wasn't prioritized for test coverage.
