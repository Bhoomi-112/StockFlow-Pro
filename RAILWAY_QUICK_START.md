# 🚂 Railway - Quick Start (5 Minutes)

## The Fastest Path to Production

### 1. Push Code to GitHub
```bash
git add .
git commit -m "Ready for Railway deployment"
git push origin main
```

### 2. Create Railway Project
- Go to https://railway.app
- Click "New Project" → "Deploy from GitHub repo"
- Select your StockFlow repo
- Authorize Railway

### 3. Add MySQL Database
- In Railway dashboard: "Add Service" → "Database" → "MySQL"
- Wait 2-3 minutes for initialization

### 4. Get MySQL Credentials
1. Click "MySQL" service
2. Go to "Connect" tab
3. Copy password from connection string

### 5. Set Environment Variables
Click "Variables" and paste:
```
DB_HOST=mysql.railway.internal
DB_USER=root
DB_PASSWORD=<paste-from-mysql-connect-tab>
DB_NAME=ecommerce_inventory
JWT_SECRET_KEY=<run: openssl rand -hex 32>
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
ENVIRONMENT=production
DEBUG=false
```

### 6. Deploy Backend
1. Select your main project (GitHub repo)
2. Click "Add Service"
3. Configure:
   - **Builder**: Dockerfile
   - **Dockerfile path**: backend/Dockerfile
4. Click "Deploy"
5. Wait 3-5 minutes for build/deploy

### 7. Initialize Database
After backend is deployed, run in Railway terminal:
```bash
railway login
railway service select
railway run bash

# Inside container:
mysql -h $DB_HOST -u root -p$DB_PASSWORD $DB_NAME < sql/schema.sql
mysql -h $DB_HOST -u root -p$DB_PASSWORD $DB_NAME < sql/views.sql
mysql -h $DB_HOST -u root -p$DB_PASSWORD $DB_NAME < sql/procedures.sql
mysql -h $DB_HOST -u root -p$DB_PASSWORD $DB_NAME < sql/triggers.sql

# Optional seed data:
cd backend
python seed.py
```

### 8. Deploy Frontend (Option A: Vercel - Easiest)
```bash
npm install -g vercel
cd frontend
vercel deploy --public
```

### 8. Deploy Frontend (Option B: Railway - Use Dockerfile)
Same as backend but use Dockerfile.frontend

### ✅ Done!
- Backend: `https://your-app-xxxx.up.railway.app`
- Frontend: `https://your-app.vercel.app` (or Railway subdomain)

---

## Test It

```bash
# Check backend alive
curl https://your-app-xxxx.up.railway.app/

# Check API docs
https://your-app-xxxx.up.railway.app/docs

# Check products loaded
curl https://your-app-xxxx.up.railway.app/products/
```

---

## Troubleshooting Quick Fixes

| Issue | Fix |
|-------|-----|
| Backend won't deploy | Check logs: `railway logs` |
| DB connection failed | Verify `DB_HOST=mysql.railway.internal` |
| Frontend can't reach API | Update API base URL in frontend/js/app.js |
| Tests show 502 error | MySQL not initialized - run schema.sql |

---

## Files Used for Deployment

- ✅ `backend/Dockerfile` - Backend containerization
- ✅ `docker-compose.yml` - Local testing (optional)
- ✅ `.railway.toml` - Railway config
- ✅ `railway.json` - Additional config
- ✅ `RAILWAY_SETUP.md` - Full guide with all details
