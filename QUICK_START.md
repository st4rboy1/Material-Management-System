# MMS Quick Start Guide

Deploy the Material Management System in 5 minutes.

## TL;DR

```bash
# 1. Clone
git clone git@github.com:st4rboy1/Material-Management-System.git
cd Material-Management-System

# 2. Generate secure .env
cat > .env << 'EOF'
JWT_SECRET=$(openssl rand -base64 32)
POSTGRES_PASSWORD=$(openssl rand -base64 24)
POSTGRES_USER=mms_user
DB_NAME=material_management
DB_PORT=5432
API_PORT=5000
FRONTEND_PORT=3000
BACKEND_URL=http://localhost:5000
NODE_ENV=development
LOG_LEVEL=info
EOF

# 3. Fill in secrets
JWT_SECRET=$(openssl rand -base64 32)
POSTGRES_PASSWORD=$(openssl rand -base64 24)
sed -i "s|JWT_SECRET=.*|JWT_SECRET=$JWT_SECRET|" .env
sed -i "s|POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$POSTGRES_PASSWORD|" .env

# 4. Deploy
chmod +x ./dev.sh
./dev.sh
```

**Done!** Visit http://localhost:3000

---

## After Deployment

### Login
- **Username:** `admin`
- **Password:** `Password123!`
- **Frontend:** http://localhost:3000
- **API Docs:** http://localhost:5000/api-docs

### Useful Commands

```bash
# Stop services
docker compose down

# View logs
docker compose logs -f

# Backup database
./scripts/backup.sh

# Restore from backup
./scripts/restore.sh backups/mms_backup_YYYYMMDD_HHMMSS.sql

# Customize default seed data
./scripts/update-seed.sh
```

### Files to Review

- **DEPLOYMENT.md** - Full deployment guide
- **SEED_CUSTOMIZATION.md** - Customize users/data
- **docker-compose.yml** - System configuration
- **.env** - Environment variables

---

## Need Help?

1. Check logs: `docker compose logs -f`
2. Restart: `docker compose down && ./dev.sh`
3. Reset DB: `docker compose down -v && ./dev.sh`

For more details, see **DEPLOYMENT.md**.
