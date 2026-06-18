# Hidaya SMS — Supabase Edition

```
Hidaya/
├── Hidaya-backend/     ← Node.js + Express + Supabase REST API  (port 5000)
└── Hidaya-front/       ← React + Vite frontend                  (port 5173)
```

---

## ✅ Database: Supabase PostgreSQL (no MAMP required)

| | Old | New |
|---|---|---|
| Database | MySQL (MAMP) | PostgreSQL (Supabase) |
| Connection | mysql2 pool | @supabase/supabase-js |
| Hosting | Local MAMP | Supabase cloud |

---

## 🗄️ Step 1 — Set up Supabase Database

1. Go to **https://supabase.com/dashboard** → open your project
2. Click **SQL Editor** → paste the contents of `Hidaya-backend/db/supabase-schema.sql`
3. Click **Run** — this creates all 14 tables + seed data (subjects + settings)

---

## 🔑 Step 2 — Add your Supabase Service Key

Edit `Hidaya-backend/.env` and replace `PASTE_YOUR_NEW_SECRET_KEY_HERE` with your actual Supabase **service_role** secret key:

```
SUPABASE_URL=https://ftavptqbfqybnesaagxy.supabase.co
SUPABASE_SERVICE_KEY=your_service_role_secret_key_here
JWT_SECRET=hidaya_secret_2024
PORT=5000
```

You can find your service key at:
**Supabase Dashboard → Settings → API → service_role secret**

---

## 🌱 Step 3 — Seed Demo Data

```bash
cd Hidaya-backend
npm run seed
```

This creates all users with correct bcrypt passwords, teachers, students, payments, timetable, etc.

---

## 🚀 Step 4 — Start the Backend

```bash
cd Hidaya-backend
npm run dev
```

Server runs at **http://localhost:5000**

---

## 🌐 Step 5 — Start the Frontend

```bash
cd Hidaya-front
npm run dev
```

Frontend runs at **http://localhost:5173**

---

## 🔑 Login Credentials

| Role | Login ID | Password |
|---|---|---|
| Owner | `owner01` | `owner123` |
| Manager | `mgr01` | `manager123` |
| Teacher | `t01` – `t04` | `pass01` – `pass04` |
| Assistant | `a01` – `a02` | `pass01` – `pass02` |

---

## 📡 API Endpoints (unchanged)

All routes remain the same — `/api/auth`, `/api/students`, `/api/teachers`, etc.
The backend handles all business logic and talks to Supabase using the service key.
The frontend talks only to the Express backend (via Vite proxy `/api` → `localhost:5000`).

---

## 🏗️ Architecture

```
Frontend (React :5173)
  └── /api/* ──proxy──▶ Backend (Express :5000)
                              └── Supabase PostgreSQL (cloud)
```

---

## 🛑 No MAMP needed

MAMP, MySQL, and `mysql2` have been completely removed. The project runs entirely on Supabase cloud PostgreSQL.
