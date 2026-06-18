# Hidaya SMS — Full Project

```
Hidaya/
├── Hidaya-backend/     ← Node.js + Express + MySQL REST API
└── Hidaya-front/       ← React + Vite frontend
```

---

## ✅ Status: COMPLETE

All backend controllers, routes, DB schema, seed data, and frontend API
integration are fully built and in sync.

---

## 🗄️ Step 1 — Import the Database (MAMP)

1. Open **MAMP** → Start servers
2. Open **phpMyAdmin** → `http://localhost/phpmyadmin`
3. Click **"New"** → create database named `hidayadb` (utf8mb4_unicode_ci)
4. Click `hidayadb` → **Import** tab
5. Choose file: `Hidaya-backend/db/schema.sql` → click **Go**

---

## 🌱 Step 2 — Seed Demo Data

Open a terminal in `Hidaya-backend/`:

```bash
cd Hidaya-backend
npm run seed
```

This creates all users, teachers, assistants, students, payments, timetable,
results, and topics with proper bcrypt passwords.

---

## 🚀 Step 3 — Start the Backend

In `Hidaya-backend/` (keep this terminal open):

```bash
npm run dev
```

Backend runs at: **http://localhost:5000**
Health check: **http://localhost:5000/api/health**

---

## 🌐 Step 4 — Start the Frontend

In a **second terminal**, in `Hidaya-front/`:

```bash
npm run dev
```

Frontend runs at: **http://localhost:5173**

---

## 🔑 Login Credentials (after seeding)

| Role      | Login ID  | Password     |
|-----------|-----------|--------------|
| Owner     | owner01   | owner123     |
| Manager   | mgr01     | manager123   |
| Assistant | a01       | pass01       |
| Assistant | a02       | pass02       |
| Teacher   | t01       | pass01       |
| Teacher   | t02       | pass02       |
| Teacher   | t03       | pass03       |
| Teacher   | t04       | pass04       |

---

## 📡 API Overview

| Route              | Auth         | Description                        |
|--------------------|--------------|------------------------------------|
| POST /api/auth/login     | Public  | Login with login_id + password     |
| GET  /api/auth/me        | JWT     | Get current user                   |
| GET  /api/students       | JWT     | All students                       |
| GET  /api/teachers       | JWT     | All teachers                       |
| GET  /api/assistants     | JWT     | All assistants                     |
| GET  /api/payments       | JWT     | All payments                       |
| GET  /api/payments/stats | JWT     | Paid/unpaid totals                 |
| GET  /api/results        | JWT     | All student results                |
| GET  /api/attendance     | JWT     | Attendance records                 |
| GET  /api/timetable      | JWT     | Full timetable grid                |
| GET  /api/tasks          | JWT     | All tasks                          |
| GET  /api/topics         | JWT     | Daily topics                       |
| GET  /api/reports/overview         | JWT | School-wide stats            |
| GET  /api/reports/teacher-tasks    | JWT | Per-teacher task completion  |
| GET  /api/reports/grade-distribution | JWT | Students per grade         |
| GET  /api/reports/attendance-breakdown | JWT | Attendance by type       |
| GET  /api/zakat/calculate | JWT    | Zakat calculation for owner        |
| POST /api/zakat/save      | JWT    | Save a zakat record                |
| PUT  /api/zakat/income    | JWT    | Update owner income                |
| GET  /api/users           | Manager| All user accounts                  |
| PUT  /api/users/:id       | Manager| Update user data                   |
| PUT  /api/users/:id/password | Manager | Reset user password           |
| DELETE /api/users/:id    | Manager | Delete user                        |
| GET  /api/settings        | Manager| All settings                       |
| PUT  /api/settings/:key   | Manager| Update a setting                   |

---

## ⚙️ Environment (.env)

Located at `Hidaya-backend/.env`:

```
DB_HOST=localhost
DB_PORT=3306
DB_NAME=hidayadb
DB_USER=root
DB_PASSWORD=root
JWT_SECRET=hidaya_secret_2024
PORT=5000
```

---

## 🔄 How the Proxy Works

In development, Vite proxies all `/api/*` requests from the frontend
(port 5173) to the backend (port 5000). This is configured in
`Hidaya-front/vite.config.js` — no CORS issues in dev.

---

## 🏗️ Architecture

```
Frontend (React/Vite :5173)
  └── /api/* ──proxy──▶ Backend (Express :5000)
                              └── MySQL (MAMP :3306)
                                    └── hidayadb
```

**Frontend**: `src/api/index.js` — single API service file, all calls go
through here. Auth token stored in localStorage as `hidaya_token`.

**Backend**: `controllers/` handle business logic, `routes/` wire URLs,
`middleware/auth.js` validates JWT, `middleware/isManager.js` restricts
manager-only endpoints.

**Zakat calculation**: Islamic formula — Nisab = 595 ETB (configurable in
settings table), Rate = 2.5%, liable if annual_income ≥ nisab.
