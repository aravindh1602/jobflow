# JobFlow — Design Decisions

This document records the major trade-offs made while building JobFlow, and why. Each
section states the decision, the alternative(s) considered, and the cost of the choice made.

## 1. Workers coordinate through the database, not a message broker

**Decision**: Workers claim jobs by running a conditional `UPDATE jobs SET status='running' ...
WHERE status='queued'` against MySQL directly (`jobModel.claimJobsForQueue`). There is no
RabbitMQ, Redis, SQS, or Kafka involved.

**Alternative considered**: A real message queue (e.g. Redis + BullMQ, or RabbitMQ) pushing
jobs to workers instead of workers pulling from the DB.

**Trade-off accepted**:
- ✅ One less moving part to install, configure, and operate — the whole system runs on
  Node + MySQL, which matches the assignment's tech stack constraints.
- ✅ The claim is naturally atomic: MySQL guarantees only one connection's `UPDATE` can
  affect a given row when two workers race for it, so there's no risk of double-execution
  even without a broker's delivery guarantees.
- ❌ Workers poll on an interval (`WORKER_POLL_INTERVAL_MS`, default 2s) instead of receiving
  jobs the instant they're queued — there's up to ~2s of added latency per job compared to a
  push-based broker.
- ❌ Polling N workers against one MySQL instance doesn't scale as gracefully as a broker
  would at very high throughput (thousands of jobs/sec). For this project's scale (a demo /
  assignment, not a production SaaS), that ceiling is acceptable.

## 2. Row-level locking instead of a dedicated lock table or Redis

**Decision**: A job's "lock" is just two columns on the `jobs` row itself: `locked_by`
(worker id) and `locked_at` (timestamp). The scheduler reclaims stale locks with:
```sql
UPDATE jobs SET status='queued', locked_by=NULL, locked_at=NULL
WHERE status='running' AND locked_at < NOW() - INTERVAL ? SECOND
```

**Alternative considered**: A separate `job_locks` table, or a Redis-based distributed lock
(e.g. Redlock).

**Trade-off accepted**:
- ✅ Simpler schema, one fewer table to keep in sync, no extra infrastructure.
- ✅ Reclaiming stale jobs (from crashed workers) is a single SQL statement instead of a
  cross-system reconciliation between MySQL and Redis.
- ❌ MySQL is now on the critical path for every claim attempt across every worker. Under
  heavy load this row-locking approach contends more than a purpose-built lock service would.
- ❌ The stale-lock timeout (`STALE_LOCK_TIMEOUT_MS`, default 60s) is a blunt instrument: a
  slow-but-still-alive worker running a job for longer than that will have its job yanked
  back into `queued` and potentially double-run. Real systems (like Temporal) solve this with
  worker heartbeats tied to individual task leases rather than a fixed timeout — that's future
  work here, not implemented in this version.

## 3. Sockets plus polling, instead of a full pub/sub layer

**Decision**: Socket.io pushes events (`job:created`, `scheduler:promoted`,
`scheduler:reclaimed`) from the API server, and the dashboard *also* polls
`GET /queues/:id/stats` and `GET /jobs/queue/:id` every 3 seconds
(`setInterval(refreshAll, 3000)` in `dashboard.js`).

**Alternative considered**: Have workers also connect to Socket.io (or publish to a Redis
pub/sub channel the API server subscribes to) so every state change is pushed instantly with
no polling at all.

**Trade-off accepted**:
- ✅ Workers stay simple — they only need a MySQL connection, not a Socket.io client or a
  Redis dependency. This keeps `worker/` decoupled from `server/`.
- ✅ Polling is a reliability fallback for free: even if a socket event is dropped or the
  client briefly disconnects, the dashboard self-heals within 3 seconds.
- ❌ Job completions/failures (which happen inside the worker process) aren't pushed in real
  time — only the *creation* of a job and scheduler ticks are. The dashboard's perceived
  "live-ness" for job status changes is bounded by the 3s poll interval, not truly instant.
- ❌ Polling N connected dashboard clients every 3s adds constant background load to the API
  server and database, whether or not anything actually changed.

## 4. Concurrency limits enforced per-queue, not globally

**Decision**: Each queue has a `concurrency_limit` column, and the dispatcher
(`dispatcher.service.js`) calculates `capacity = concurrency_limit - currently_running` per
queue, independently for every queue, every dispatch cycle.

**Alternative considered**: A single global worker pool size (e.g. "each worker process runs
at most 5 jobs total, regardless of which queue they're from").

**Trade-off accepted**:
- ✅ Matches real-world scheduling needs — e.g. an `emails` queue can run 5 concurrent sends
  while a `reports` queue is capped at 1 because report generation is memory-heavy.
- ✅ Queues can be paused/resumed independently without affecting others.
- ❌ A busy queue can still starve a quiet one for *worker attention* — dispatch iterates
  queues in a fixed order (`dispatchAcrossAllQueues`), so a queue earlier in that order with
  jobs always available will be serviced first each poll cycle. There's no fairness/priority
  weighting across queues, only within a queue.

## 5. JWT in `localStorage`, not an httpOnly cookie

**Decision**: The frontend stores the JWT in `localStorage` (`public/js/api.js`) and attaches
it as an `Authorization: Bearer` header.

**Alternative considered**: Set the JWT as an `httpOnly` cookie so client-side JS can never
read it, mitigating XSS-based token theft.

**Trade-off accepted**:
- ✅ Much simpler to implement for a project with a static-file frontend and no
  server-rendered views — no CSRF token dance, no cookie `SameSite`/`Secure` configuration.
- ❌ Meaningfully weaker against XSS: any injected script can read `localStorage` and steal
  the token. For a real production deployment handling sensitive data, the httpOnly-cookie
  approach is the safer default and should replace this before shipping publicly.

## 6. Cron-recurring jobs are schema-ready but not fully wired up

**Decision**: The `jobs` table has a `cron_expression` column and the API accepts it on job
submission, but the current `scheduler.service.js` only promotes `pending → queued` jobs by
`run_at`; it does not yet re-materialize a new job row every time a cron expression fires.

**Alternative considered**: Fully implement recurring jobs now, registering a dynamic
`node-cron` task per unique `cron_expression` that inserts a fresh job row on each tick.

**Trade-off accepted**:
- ✅ Kept the initial scope shippable — one-off scheduled jobs (`run_at` in the future) work
  end-to-end, retries work, concurrency limits work, and that's enough to demonstrate the
  distributed-scheduling concepts the assignment is about.
- ❌ True recurring jobs (e.g. "run every day at 9am") are not yet functional — this is the
  most significant known gap and the natural next feature to build (see the "Future Work"
  section of the README).

## 7. Demo job handlers simulate work instead of doing real I/O

**Decision**: `sendEmail`, `resizeImage`, and `generateReport` in `worker/handlers/` don't
actually send email or touch images — they `setTimeout` to simulate latency and
`generateReport` randomly throws ~15% of the time.

**Trade-off accepted**:
- ✅ The project runs with zero external dependencies (no SMTP credentials, no image
  processing library, no real report engine) — anyone can clone it and see retries/failures
  happen without configuring third-party services.
- ❌ It's a simulation, not a production job handler. Wiring `sendEmail` to `nodemailer`, or
  `resizeImage` to `sharp`, is a deliberate follow-up step left for whoever adopts this as a
  real tool, not a limitation of the scheduling engine itself.
