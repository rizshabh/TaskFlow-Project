# ⚡ TaskFlow — Scalable REST API with Auth & RBAC

A full-stack application featuring a secure REST API (Node.js + Express + PostgreSQL) with JWT authentication, role-based access control, and a React frontend.

---

## 🚀 Features

### Backend
- ✅ User registration & login with **bcrypt** password hashing
- ✅ **JWT** authentication with expiry & validation
- ✅ **Role-based access** (user / admin) with middleware guards
- ✅ Full **CRUD** for Tasks (secondary entity)
- ✅ **Pagination, filtering & search** on all list endpoints
- ✅ **API versioning** (`/api/v1/`)
- ✅ Centralized **error handling** & input **validation**
- ✅ **Swagger UI** documentation at `/api-docs`
- ✅ **Rate limiting** (global + auth-specific)
- ✅ Security headers via **Helmet**, CORS, input sanitization
- ✅ PostgreSQL with **auto-trigger** updated_at, indexed queries

### Frontend (React)
- ✅ Register / Login with role selection
- ✅ JWT stored in localStorage, auto-attached to requests
- ✅ Protected dashboard (redirects if unauthenticated)
- ✅ Full task CRUD with modal form
- ✅ Filter by status, priority, and search
- ✅ Admin stats panel (user count, task counts)
- ✅ Auto-logout on 401

---

## 🗂 Project Structure

```
taskflow/
├── backend/
│   ├── src/
│   │   ├── app.js               # Express entry point
│   │   ├── config/
│   │   │   ├── db.js            # PostgreSQL pool
│   │   │   ├── migrate.js       # DB schema migration
│   │   │   └── swagger.js       # Swagger config
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── taskController.js
│   │   │   └── adminController.js
│   │   ├── middleware/
│   │   │   ├── auth.js          # JWT verify + role guard
│   │   │   └── errorHandler.js  # Validation + global errors
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── taskRoutes.js
│   │   │   └── adminRoutes.js
│   │   └── utils/
│   │       ├── jwt.js
│   │       └── response.js
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── src/
    │   ├── api/index.js         # Axios instance + API calls
    │   ├── context/AuthContext.js
    │   ├── pages/
    │   │   ├── AuthPage.js      # Login + Register
    │   │   └── Dashboard.js     # Task management UI
    │   └── App.js
    └── package.json
```

---

## ⚙️ Setup & Installation

### Prerequisites
- Node.js 18+
- PostgreSQL 14+

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/taskflow.git
cd taskflow

# Backend
cd backend
npm install
cp .env.example .env   # Fill in your DB credentials and JWT secret

# Frontend
cd ../frontend
npm install
```

### 2. Configure Environment

Edit `backend/.env`:
```env
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=taskflow_db
DB_USER=postgres
DB_PASSWORD=your_password
JWT_SECRET=a_long_random_secret_string
JWT_EXPIRES_IN=7d
```

### 3. Create Database & Run Migration

```bash
# Create database in psql
psql -U postgres -c "CREATE DATABASE taskflow_db;"

# Run migration
cd backend
node src/config/migrate.js
```

### 4. Start Servers

```bash
# Terminal 1 — Backend
cd backend
npm run dev     # nodemon for hot reload
# OR
npm start

# Terminal 2 — Frontend
cd frontend
npm start
```

- **Backend API**: http://localhost:5000
- **Swagger Docs**: http://localhost:5000/api-docs
- **Frontend**: http://localhost:3000

---

## 📡 API Reference

### Auth Endpoints
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/auth/register` | ❌ | Register new user |
| POST | `/api/v1/auth/login` | ❌ | Login, receive JWT |
| GET | `/api/v1/auth/me` | ✅ | Get profile |
| PUT | `/api/v1/auth/me` | ✅ | Update profile |

### Task Endpoints
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/v1/tasks` | ✅ | List tasks (paginated) |
| POST | `/api/v1/tasks` | ✅ | Create task |
| GET | `/api/v1/tasks/:id` | ✅ | Get task |
| PUT | `/api/v1/tasks/:id` | ✅ | Update task |
| DELETE | `/api/v1/tasks/:id` | ✅ | Delete task |

### Admin Endpoints (Admin role only)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/v1/admin/stats` | 🔐 Admin | Dashboard stats |
| GET | `/api/v1/admin/users` | 🔐 Admin | List all users |
| PATCH | `/api/v1/admin/users/:id/toggle-status` | 🔐 Admin | Activate/deactivate user |
| PATCH | `/api/v1/admin/users/:id/role` | 🔐 Admin | Change user role |

### Query Params (Tasks)
- `page`, `limit` — pagination
- `status` — filter by status (`pending`, `in_progress`, `completed`, `cancelled`)
- `priority` — filter by priority (`low`, `medium`, `high`)
- `search` — search title/description

---

## 🗄 Database Schema

```sql
-- Users
CREATE TABLE users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(100) NOT NULL,
  email       VARCHAR(255) UNIQUE NOT NULL,
  password    VARCHAR(255) NOT NULL,          -- bcrypt hashed
  role        VARCHAR(20) DEFAULT 'user',     -- 'user' | 'admin'
  is_active   BOOLEAN DEFAULT true,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Tasks
CREATE TABLE tasks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       VARCHAR(255) NOT NULL,
  description TEXT,
  status      VARCHAR(20) DEFAULT 'pending',  -- pending|in_progress|completed|cancelled
  priority    VARCHAR(10) DEFAULT 'medium',   -- low|medium|high
  due_date    TIMESTAMPTZ,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 🔐 Security Practices

- **Passwords**: bcrypt with cost factor 12
- **JWT**: Signed with HS256, includes `issuer` claim, verified on every request
- **Rate Limiting**: 100 req/15min globally; 20 req/15min on auth routes
- **Input Validation**: express-validator on all POST/PUT routes
- **Security Headers**: Helmet (CSP, XSS, HSTS, etc.)
- **CORS**: Whitelist-only origin
- **Body Size Limit**: 10kb to prevent large payload attacks
- **Role Guards**: Middleware enforces role before controller runs

---

## 📈 Scalability Note

See [SCALABILITY.md](./SCALABILITY.md) for architecture notes.

---

## 📖 API Documentation

Interactive Swagger UI available at: **http://localhost:5000/api-docs**

A Postman collection can be imported from the `/swagger` folder (export from Swagger UI or use the OpenAPI spec at `/api-docs.json`).
