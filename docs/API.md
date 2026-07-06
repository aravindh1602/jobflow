# JobFlow — API Documentation

Base URL: `http://localhost:5000/api`

All responses share this envelope:
```json
{ "success": true, "message": "...", "data": { } }
```
or on failure:
```json
{ "success": false, "message": "...", "errors": [ ] }
```

All routes except `/auth/register` and `/auth/login` require:
```
Authorization: Bearer <jwt>
```

---

## Auth

### POST `/auth/register`
Create a new user account.

**Body**
```json
{ "name": "Ada Admin", "email": "ada@example.com", "password": "Password123!" }
```
| Field | Type | Rules |
|---|---|---|
| name | string | required |
| email | string | required, valid email |
| password | string | required, min 6 chars |

**201 Created**
```json
{
  "success": true,
  "message": "Registered successfully",
  "data": {
    "user": { "id": 1, "name": "Ada Admin", "email": "ada@example.com" },
    "token": "<jwt>"
  }
}
```
**409 Conflict** — email already registered.

---

### POST `/auth/login`
**Body**
```json
{ "email": "ada@example.com", "password": "Password123!" }
```
**200 OK** — same shape as register's `data`.
**401 Unauthorized** — wrong email or password.

---

### GET `/auth/me`
Returns the authenticated user's profile. Requires `Authorization` header.

**200 OK**
```json
{ "success": true, "data": { "user": { "id": 1, "name": "Ada Admin", "email": "ada@example.com", "created_at": "..." } } }
```

---

## Organizations

### POST `/organizations`
Creates an organization and makes the caller its `admin`.

**Body**: `{ "name": "Acme Corp" }`

**201 Created**
```json
{ "data": { "organization": { "id": 1, "name": "Acme Corp", "slug": "acme-corp-abc123", "owner_id": 1 } } }
```

### GET `/organizations`
Lists organizations the caller is a member of.

**200 OK**: `{ "data": { "organizations": [ { "id": 1, "name": "Acme Corp", ... } ] } }`

### POST `/organizations/:orgId/members`
Adds an existing user to the organization. Caller must be an `admin` of that org.

**Body**: `{ "email": "member@example.com", "role": "member" }`

**200 OK** on success. **403 Forbidden** if caller isn't an admin. **404 Not Found** if no user has that email.

---

## Projects

### POST `/projects`
**Body**: `{ "orgId": 1, "name": "Billing System", "description": "optional" }`

**201 Created**: `{ "data": { "project": { "id": 1, "org_id": 1, "name": "Billing System" } } }`
**403 Forbidden** if the caller isn't a member of `orgId`.

### GET `/projects/org/:orgId`
Lists projects in an organization. **403** if not a member.

### DELETE `/projects/:id`
Deletes a project (cascades to its queues and jobs via `ON DELETE CASCADE`).

---

## Queues

### POST `/queues`
**Body**: `{ "projectId": 1, "name": "emails", "concurrencyLimit": 5 }`

`concurrencyLimit` defaults to `3` if omitted — it's the max number of jobs this queue will
run simultaneously across all workers.

**201 Created**: `{ "data": { "queue": { "id": 2, "project_id": 1, "name": "emails", "concurrency_limit": 5 } } }`

### GET `/queues/project/:projectId`
Lists queues in a project.

### POST `/queues/:id/pause`
Sets `is_paused = true`. Paused queues are skipped by the dispatcher — jobs stay `queued`
but are never claimed until resumed.

### POST `/queues/:id/resume`
Sets `is_paused = false`.

### GET `/queues/:id/stats`
Returns job counts grouped by status for this queue.

**200 OK**
```json
{ "data": { "stats": { "pending": 2, "queued": 1, "running": 0, "completed": 14, "failed": 1, "cancelled": 0 } } }
```

---

## Jobs

### POST `/jobs`
Submit a job to a queue.

**Body**
```json
{
  "queueId": 2,
  "type": "send_email",
  "payload": { "to": "customer@example.com", "subject": "Invoice due" },
  "priority": "normal",
  "runAt": "2026-07-06 09:00:00",
  "cronExpression": null,
  "maxRetries": 3
}
```
| Field | Type | Notes |
|---|---|---|
| queueId | int | required |
| type | string | required; must match a handler registered in `worker/handlers/` |
| payload | object | passed as-is to the handler |
| priority | `low` \| `normal` \| `high` | default `normal` |
| runAt | datetime string | default: now (immediate) |
| cronExpression | string | reserved for recurring jobs (see Design Decisions) |
| maxRetries | int | default `3` |

**201 Created**: `{ "data": { "job": { "id": 10, "status": "pending", ... } } }`
Also emits a `job:created` Socket.io event.

### GET `/jobs/queue/:queueId?status=&limit=&offset=`
Lists jobs in a queue, optionally filtered by `status`, paginated with `limit`/`offset`
(default `limit=50, offset=0`).

### GET `/jobs/:id`
Returns a single job plus its execution logs.

**200 OK**: `{ "data": { "job": { ... }, "logs": [ { "message": "Picked up by worker-...", "level": "info", "created_at": "..." } ] } }`

### POST `/jobs/:id/cancel`
Cancels a job. Only works while the job is still `pending` (hasn't been claimed yet).

### POST `/jobs/:id/retry`
Re-queues a `failed` job: resets it to `pending`, clears the lock and error, sets `run_at = NOW()`.

---

## Status codes used throughout

| Code | Meaning |
|---|---|
| 200 | Success |
| 201 | Resource created |
| 401 | Missing/invalid JWT, or wrong login credentials |
| 403 | Authenticated, but not authorized for this org/project |
| 404 | Resource not found |
| 409 | Conflict (e.g. duplicate email) |
| 422 | Validation failed (see `errors` array for field-level messages) |
| 500 | Unexpected server error |

## Job status lifecycle

```
pending --(scheduler, run_at reached)--> queued --(worker claims)--> running
running --(handler succeeds)--> completed
running --(handler throws, attempts < max_retries)--> pending (retry with backoff)
running --(handler throws, attempts >= max_retries)--> failed
running --(worker crashes, lock goes stale)--> queued (reclaimed by scheduler)
pending --(user cancels)--> cancelled
failed --(user retries)--> pending
```
