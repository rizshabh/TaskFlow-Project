# 📈 TaskFlow — Scalability & Architecture Notes

## Current Architecture

```
Client (React) → Nginx → Node.js/Express → PostgreSQL
```

The current monolithic design is intentionally simple but built to scale horizontally. Here's how:

---

## 1. Horizontal Scaling (Load Balancing)

The API is **stateless** — JWTs contain all session data, so any instance can serve any request.

```
                    ┌─────────────┐
                    │  Load       │
Clients ───────────▶│  Balancer   │
                    │ (Nginx/ALB) │
                    └──────┬──────┘
               ┌───────────┼───────────┐
               ▼           ▼           ▼
          [API Node 1] [API Node 2] [API Node 3]
               └───────────┼───────────┘
                           ▼
                    [PostgreSQL Primary]
                           │
                    [Read Replicas]
```

**Implementation**: Use PM2 cluster mode locally, or deploy multiple containers behind an ALB (AWS) or Nginx upstream pool.

---

## 2. Database Scaling

### Connection Pooling
- `pg.Pool` with `max: 20` connections per instance prevents exhaustion.
- At scale: use **PgBouncer** as a connection pooler in front of Postgres.

### Read Replicas
- Route read-heavy queries (`GET /tasks`, `GET /admin/users`) to read replicas.
- Writes (`INSERT`, `UPDATE`, `DELETE`) go to primary.

### Indexes
- `idx_tasks_user_id` — speeds up per-user task queries
- `idx_tasks_status` — speeds up status filtering
- `idx_users_email` — speeds up login lookup

---

## 3. Caching (Redis)

For high-traffic deployments, add Redis caching:

```javascript
// Cache admin stats (changes infrequently)
const cached = await redis.get('admin:stats');
if (cached) return res.json(JSON.parse(cached));

const stats = await computeStats();
await redis.set('admin:stats', JSON.stringify(stats), 'EX', 60); // 60s TTL
```

**Cache targets**:
| Data | TTL | Strategy |
|------|-----|----------|
| Admin dashboard stats | 60s | Read-through |
| User profile | 5min | Cache-aside, invalidate on update |
| Task lists | 30s | Per-user key, invalidate on write |

Also use Redis for **rate limiting** (shared across instances) and **session blacklisting** (revoked tokens).

---

## 4. Microservices Migration Path

When the monolith needs to split:

```
┌─────────────┐    ┌──────────────┐    ┌──────────────┐
│ Auth Service│    │ Task Service │    │ Admin Service│
│ (users/jwt) │    │ (tasks CRUD) │    │ (reporting)  │
└──────┬──────┘    └──────┬───────┘    └──────┬───────┘
       │                  │                    │
       └──────────────────┴────────────────────┘
                          │
                  [API Gateway / BFF]
                          │
                       Clients
```

The codebase is already modularized: controllers, routes, and middleware are separated by domain. Splitting means extracting each folder into its own service with its own DB.

---

## 5. Docker Deployment

```dockerfile
# backend/Dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY src ./src
EXPOSE 5000
CMD ["node", "src/app.js"]
```

```yaml
# docker-compose.yml
version: '3.8'
services:
  api:
    build: ./backend
    env_file: ./backend/.env
    ports: ["5000:5000"]
    depends_on: [db]
    deploy:
      replicas: 3           # Scale horizontally

  db:
    image: postgres:15
    environment:
      POSTGRES_DB: taskflow_db
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data

  nginx:
    image: nginx:alpine
    ports: ["80:80"]
    # Round-robin across api replicas

volumes:
  pgdata:
```

---

## 6. Logging & Monitoring

- **Morgan**: HTTP request logging (already integrated)
- **Winston**: Structured logging to files/CloudWatch
- **Sentry / Datadog**: Error tracking and APM
- **Prometheus + Grafana**: Metrics (requests/sec, latency p95, DB pool usage)

---

## 7. CI/CD Pipeline

```
Git Push → GitHub Actions:
  1. Run tests (Jest)
  2. Build Docker image
  3. Push to ECR / Docker Hub
  4. Deploy to ECS / Kubernetes
  5. Run DB migrations
  6. Health check → rollback if failed
```

---

## Summary

| Concern | Solution |
|---------|---------|
| Stateless sessions | JWT (no server-side state) |
| DB connection overload | pg.Pool + PgBouncer |
| Repeated reads | Redis caching |
| Traffic spikes | Horizontal scaling + load balancer |
| Service growth | Microservices extraction path |
| Deployment | Docker + docker-compose / Kubernetes |
| Observability | Morgan + Winston + Sentry |
