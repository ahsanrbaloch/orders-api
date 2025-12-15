# Orders API - NestJS Implementation

Production-ready Orders API with idempotent creation, optimistic locking, keyset pagination, and transactional outbox pattern.

## Features

- ✅ **Idempotent Order Creation**: Prevents duplicate orders using Redis-backed idempotency keys (1-hour TTL)
- ✅ **Optimistic Locking**: Concurrent update protection with If-Match version headers
- ✅ **Transactional Outbox**: Atomic order closure with guaranteed event publishing
- ✅ **Keyset Pagination**: Stable, cursor-based pagination (no duplicates or skips)
- ✅ **Multi-Tenancy**: Tenant isolation via X-Tenant-Id headers
- ✅ **Correlation ID Tracking**: Request tracing with X-Request-ID
- ✅ **Health Checks**: Liveness and readiness probes for Kubernetes
- ✅ **OpenAPI/Swagger**: Interactive API documentation at `/api`

## Tech Stack

- **Framework**: NestJS 10.x with TypeScript
- **Database**: PostgreSQL 15 (TypeORM)
- **Cache**: Redis 7 (for idempotency keys)
- **Event Publishing**: Mock Pulsar (console logging)
- **Validation**: class-validator + class-transformer
- **Documentation**: Swagger/OpenAPI
- **Package Manager**: pnpm

## Prerequisites

- Node.js 20.x or higher
- pnpm 8.x or higher
- Docker and Docker Compose (for PostgreSQL + Redis)

## Quick Start

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Configure Environment

Copy the example environment file:

```bash
cp .env.example .env
```

### 3. Start Infrastructure

Start PostgreSQL and Redis using Docker Compose:

```bash
docker-compose up -d
```

Verify containers are running:

```bash
docker-compose ps
```

### 4. Run Database Migrations

```bash
pnpm run build
pnpm run migration:run
```

### 5. Start the Application

**Development mode (with watch):**

```bash
pnpm run start:dev
```

**Production mode:**

```bash
pnpm run build
pnpm run start:prod
```

The API will be available at **http://localhost:3000**.

Swagger documentation: **http://localhost:3000/api**

---

## API Endpoints

### 1. Create Draft Order

**POST** `/api/v1/orders`

Creates a new draft order with idempotency protection.

**Headers:**
- `X-Tenant-Id` (required): Tenant identifier
- `Idempotency-Key` (required): Unique key for idempotent requests (1-hour TTL)
- `X-Request-ID` (optional): Correlation ID for tracing

**Example:**

```bash
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Content-Type: application/json" \
  -H "X-Tenant-Id: tenant-123" \
  -H "Idempotency-Key: order-create-001" \
  -d '{}'
```

**Response (201):**

```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "tenantId": "tenant-123",
  "status": "draft",
  "version": 1,
  "totalCents": null,
  "createdAt": "2025-01-26T10:30:00Z",
  "updatedAt": "2025-01-26T10:30:00Z"
}
```

---

### 2. Confirm Order

**PATCH** `/api/v1/orders/:id/confirm`

Confirms a draft order with a total amount using optimistic locking.

**Headers:**
- `X-Tenant-Id` (required)
- `If-Match` (required): Expected version number
- `X-Request-ID` (optional)

**Example:**

```bash
curl -X PATCH http://localhost:3000/api/v1/orders/123e4567-e89b-12d3-a456-426614174000/confirm \
  -H "Content-Type: application/json" \
  -H "X-Tenant-Id: tenant-123" \
  -H "If-Match: 1" \
  -d '{"totalCents": 1234}'
```

**Response (200):**

```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "tenantId": "tenant-123",
  "status": "confirmed",
  "version": 2,
  "totalCents": 1234,
  "createdAt": "2025-01-26T10:30:00Z",
  "updatedAt": "2025-01-26T10:31:00Z"
}
```

---

### 3. Close Order

**POST** `/api/v1/orders/:id/close`

Closes a confirmed order and writes to the transactional outbox.

**Example:**

```bash
curl -X POST http://localhost:3000/api/v1/orders/123e4567-e89b-12d3-a456-426614174000/close \
  -H "Content-Type: application/json" \
  -H "X-Tenant-Id: tenant-123"
```

**Response (200):**

```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "tenantId": "tenant-123",
  "status": "closed",
  "version": 3,
  "totalCents": 1234,
  "createdAt": "2025-01-26T10:30:00Z",
  "updatedAt": "2025-01-26T10:32:00Z"
}
```

---

### 4. List Orders

**GET** `/api/v1/orders`

Retrieves orders with keyset-based cursor pagination.

**Query Parameters:**
- `limit` (optional, default: 20, max: 100)
- `cursor` (optional): Base64-encoded cursor

**Example:**

```bash
# First page
curl -X GET "http://localhost:3000/api/v1/orders?limit=10" \
  -H "X-Tenant-Id: tenant-123"

# Next page
curl -X GET "http://localhost:3000/api/v1/orders?limit=10&cursor=eyJjcmVh..." \
  -H "X-Tenant-Id: tenant-123"
```

---

### 5. Health Checks

**Liveness Probe:** `GET /health/liveness`

```bash
curl http://localhost:3000/health/liveness
# Response: {"status": "ok"}
```

**Readiness Probe:** `GET /health/readiness`

```bash
curl http://localhost:3000/health/readiness
```

---

## Testing

### Run Integration Tests

```bash
# Ensure Docker services are running
docker-compose up -d

# Run all e2e tests
pnpm run test:e2e
```

---

## Project Structure

```
src/
├── main.ts                              # Application bootstrap
├── app.module.ts                        # Root module
├── config/                              # Configuration
├── common/                              # Shared utilities
│   ├── decorators/                      # @Tenant decorator
│   ├── errors/                          # Custom errors
│   ├── filters/                         # Exception filters
│   ├── guards/                          # TenantGuard
│   ├── interceptors/                    # Correlation ID, Logging
│   └── storage/                         # AsyncLocalStorage
├── events/                              # Event publishing
├── redis/                               # Redis service
├── database/                            # TypeORM setup & migrations
└── modules/
    ├── orders/                          # Orders module
    │   ├── orders.controller.ts
    │   ├── orders.service.ts           # Business logic
    │   ├── entities/                    # Order, Outbox entities
    │   ├── dto/                         # Data transfer objects
    │   └── enums/                       # OrderStatus
    └── health/                          # Health checks
```

---

## Architecture Highlights

### Idempotency Pattern

Redis key: `idempotency:{tenantId}:{idempotencyKey}`
Value: `{ requestHash: "sha256", response: {...} }`
TTL: 3600 seconds (1 hour)

- Same key + same body → replay response (200)
- Same key + different body → 409 Conflict

### Optimistic Locking

```sql
UPDATE orders
SET status = 'confirmed', total_cents = ?, version = version + 1
WHERE id = ? AND version = ?
```

If `affected = 0` → 409 Conflict

### Transactional Outbox

Single transaction:
1. Update order status to `closed`
2. Insert row into `outbox` table

Guarantees exactly-once outbox entry.

### Keyset Pagination

Cursor encodes `(created_at, id)` for stable pagination.

```sql
WHERE tenant_id = ?
  AND (created_at < ? OR (created_at = ? AND id < ?))
ORDER BY created_at DESC, id DESC
LIMIT ?
```

No duplicates or skips even with concurrent writes.

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | `development` | Environment |
| `PORT` | `3000` | Application port |
| `DATABASE_HOST` | `localhost` | PostgreSQL host |
| `DATABASE_PORT` | `5432` | PostgreSQL port |
| `DATABASE_USER` | `orders` | PostgreSQL username |
| `DATABASE_PASSWORD` | `orders` | PostgreSQL password |
| `DATABASE_NAME` | `orders_dev` | PostgreSQL database |
| `REDIS_HOST` | `localhost` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |

---

## License

UNLICENSED
