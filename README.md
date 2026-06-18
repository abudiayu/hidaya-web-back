# Hidaya SMS — Deployment Guide

```
Hidaya/
├── Hidaya-backend/   → Deploy to Render     (Node.js + Supabase)
└── Hidaya-front/     → Deploy to Vercel     (React + Vite)
```

---

## 🚀 PART 1 — Deploy Backend to Render

### 1. Push to GitHub first

Make sure `Hidaya/` is a Git repo pushed to GitHub.  
If not, run in `Hidaya/`:
```bash
git init
git add .
git commit -m "Initial Hidaya project"
# Create a repo on github.com then:
git remote add origin https://github.com/YOUR_USERNAME/hidaya.git
git push -u origin main
```

### 2. Create Render service

1. Go to **https://render.com** → Sign up / Log in
2. Click **New** → **Web Service**
3. Connect your GitHub repo
4. Set these settings:

| Setting | Value |
|---|---|
| Name | `hidaya-backend` |
| Root Directory | `Hidaya-backend` |
| Runtime | `Node` |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Plan | Free |

### 3. Add Environment Variables on Render

Go to your service → **Environment** tab → Add:

| Key | Value |
|---|---|
| `SUPABASE_URL` | `https://ftavptqbfqybnesaagxy.supabase.co` |
| `SUPABASE_SERVICE_KEY` | your `service_role` secret key |
| `JWT_SECRET` | `hidaya_secret_2024` |
| `PORT` | `10000` |
| `FRONTEND_URL` | *(add after Vercel deploy — your Vercel URL)* |

### 4. Deploy

Click **Deploy** → wait ~2 min → your backend will be live at:
```
https://hidaya-backend.onrender.com
```

Test it:
```
https://hidaya-backend.onrender.com/api/health
```
Should return: `{"success":true,"data":{"message":"Hidaya API running ✅"}}`

---

## 🌐 PART 2 — Deploy Frontend to Vercel

### 1. Update `.env.production`

Edit `Hidaya-front/.env.production` — replace the URL with your actual Render URL:
```env
VITE_API_BASE=https://hidaya-backend.onrender.com/api
VITE_SUPABASE_URL=https://ftavptqbfqybnesaagxy.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_ExfluSzg-FmMZIQm6phXPQ_C4IRtU84
```

Commit and push this change.

### 2. Deploy to Vercel

1. Go to **https://vercel.com** → Sign up / Log in
2. Click **Add New** → **Project**
3. Import your GitHub repo
4. Set:

| Setting | Value |
|---|---|
| Framework Preset | `Vite` |
| Root Directory | `Hidaya-front` |
| Build Command | `npm run build` |
| Output Directory | `dist` |

### 3. Add Environment Variables on Vercel

Go to **Settings** → **Environment Variables** → Add:

| Key | Value |
|---|---|
| `VITE_API_BASE` | `https://hidaya-backend.onrender.com/api` |
| `VITE_SUPABASE_URL` | `https://ftavptqbfqybnesaagxy.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | `sb_publishable_ExfluSzg-FmMZIQm6phXPQ_C4IRtU84` |

### 4. Deploy

Click **Deploy** → your frontend will be live at:
```
https://hidaya-front.vercel.app   (or a custom name you choose)
```

---

## 🔗 PART 3 — Connect Frontend ↔ Backend

After both are deployed:

1. Copy your Vercel URL (e.g. `https://hidaya-front.vercel.app`)
2. Go to **Render** → your backend service → **Environment**
3. Add / update: `FRONTEND_URL` = `https://hidaya-front.vercel.app`
4. Click **Save Changes** → Render will redeploy automatically

The backend CORS config allows all `*.vercel.app` domains automatically.

---

## ✅ Final Architecture

```
User Browser
    │
    ▼
Vercel (Frontend)
https://hidaya-front.vercel.app
    │  HTTPS API calls to VITE_API_BASE
    ▼
Render (Backend)
https://hidaya-backend.onrender.com/api
    │  Supabase JS SDK
    ▼
Supabase PostgreSQL
https://ftavptqbfqybnesaagxy.supabase.co
```

---

## ⚠️ Important Notes

- **Render free tier sleeps after 15 min of inactivity** — first request after sleep takes ~30 sec.  
  Upgrade to Starter ($7/mo) for always-on.

- **Never commit `.env`** — it contains your secret key. It's already in `.gitignore`.

- **Re-seed after first deploy** (if you haven't run it locally against Supabase):
  ```bash
  cd Hidaya-backend
  npm run seed
  ```

---

## 🔑 Login Credentials

| Role | ID | Password |
|---|---|---|
| Owner | `owner01` | `owner123` |
| Manager | `mgr01` | `manager123` |
| Teacher | `t01`–`t04` | `pass01`–`pass04` |
| Assistant | `a01`–`a02` | `pass01`–`pass02` |
