# Material Management System (MMS) - Internal Deployment Guide

This guide covers deploying MMS locally for internal company use.

## Quick Start (5 minutes)

### Prerequisites
- **Docker** & **Docker Compose** v2.0+
- **Git**
- **Linux/Mac** (or WSL2 on Windows)

### Step 1: Clone & Setup

```bash
# Clone the repository
git clone git@github.com:st4rboy1/Material-Management-System.git
cd Material-Management-System

# Generate secure .env file
cat > .env << 'EOF'
# Secrets (generate new values)
JWT_SECRET=$(openssl rand -base64 32)
POSTGRES_PASSWORD=$(openssl rand -base64 24)

# Database
POSTGRES_USER=mms_user
DB_NAME=material_management
DB_PORT=5432

# Ports
API_PORT=5000
FRONTEND_PORT=3000

# URLs
BACKEND_URL=http://localhost:5000
FRONTEND_URL=http://localhost:3000

# Environment
NODE_ENV=development
LOG_LEVEL=info
EOF

# Fill in the generated secrets (run these separately):
JWT_SECRET=$(openssl rand -base64 32)
POSTGRES_PASSWORD=$(openssl rand -base64 24)
sed -i "s|JWT_SECRET=.*|JWT_SECRET=$JWT_SECRET|" .env
sed -i "s|POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$POSTGRES_PASSWORD|" .env

echo "✓ .env created with secure values"
cat .env
```

### Step 2: Deploy

```bash
# Make dev script executable
chmod +x ./dev.sh

# Start all services (builds Docker images, runs migrations, seeds DB)
./dev.sh
```

The script will:
- ✅ Build Docker images for backend, frontend, database
- ✅ Start PostgreSQL, Node.js backend, React frontend
- ✅ Run database migrations
- ✅ Seed sample data
- ✅ Display logs in real-time

### Step 3: Access

Once you see `✓ All services are running!`:

| Service | URL | Login |
|---------|-----|-------|
| **Frontend** | http://localhost:3000 | `admin` / `Password123!` |
| **Backend API Docs** | http://localhost:5000/api-docs | (no auth needed) |
| **Database** | localhost:5432 | User: `mms_user` |

---

## System Architecture

```
┌─────────────────────────────────────────────────┐
│              Your Machine                       │
│                                                 │
│  ┌─────────────────────────────────────────┐   │
│  │      Docker (Containers)                │   │
│  │                                         │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────┐ │   │
│  │  │ Frontend │  │ Backend  │  │ DB   │ │   │
│  │  │  React   │  │ Node.js  │  │ PG   │ │   │
│  │  │ :3000    │  │ :5000    │  │:5432 │ │   │
│  │  └──────────┘  └──────────┘  └──────┘ │   │
│  │                                         │   │
│  └─────────────────────────────────────────┘   │
│                                                 │
│  Volumes:                                       │
│  - postgres_data (database files)              │
│  - node_modules (dependencies)                 │
└─────────────────────────────────────────────────┘
```

---

## Common Tasks

### Start/Stop Services

```bash
# Start services (from MMS directory)
./dev.sh

# Stop services (in another terminal)
docker compose down

# Stop and remove volumes (full reset)
docker compose down -v

# View logs
docker compose logs -f

# View logs for specific service
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f database
```

### Access Database Directly

```bash
# Connect to PostgreSQL
docker compose exec database psql -U mms_user -d material_management

# Some useful queries:
SELECT username, email, role FROM "User" JOIN "Role" ON "User"."roleId" = "Role".id;
SELECT COUNT(*) FROM "Material";
SELECT COUNT(*) FROM "AuditLog";
```

### Reset Database to Fresh State

```bash
# Delete DB volume (⚠️ deletes all data!)
docker compose down -v

# Restart with fresh data
./dev.sh
```

### Fresh npm Install

```bash
# Rebuild without cache
docker compose build --no-cache

# Restart
docker compose up -d
```

---

## Environment Variables

Edit `.env` to customize:

```bash
# Security
JWT_SECRET=<strong-random-32-chars>          # Change! Default won't work
POSTGRES_PASSWORD=<strong-random-24-chars>   # Change! Default won't work

# Database
POSTGRES_USER=mms_user                        # DB username
DB_NAME=material_management                   # Database name
DB_PORT=5432                                  # Database port (internal)

# Ports (what users access)
FRONTEND_PORT=3000                            # React frontend
API_PORT=5000                                 # Node.js API

# URLs (for API calls)
BACKEND_URL=http://localhost:5000             # Frontend calls this
FRONTEND_URL=http://localhost:3000            # Backend redirects here (if needed)

# Logging
NODE_ENV=development                          # Set to 'production' for less verbose logs
LOG_LEVEL=info                                # Options: debug, info, warn, error
```

---

## Backup & Restore

**IMPORTANT:** For production-grade data safety, regularly backup your database.

### Automatic Daily Backup

Create `backup.sh`:
```bash
#!/bin/bash
BACKUP_DIR="./backups"
mkdir -p "$BACKUP_DIR"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
FILE="$BACKUP_DIR/mms_backup_$TIMESTAMP.sql"
docker compose exec -T database pg_dump -U mms_user material_management > "$FILE"
echo "✓ Backup saved: $FILE"
# Keep only last 30 days
find "$BACKUP_DIR" -name "*.sql" -mtime +30 -delete
```

Run manually:
```bash
chmod +x backup.sh
./backup.sh
```

Or automate with cron (every day at 2 AM):
```bash
crontab -e
# Add this line:
0 2 * * * cd /path/to/MMS && ./backup.sh >> backup.log 2>&1
```

### Restore from Backup

```bash
# List available backups
ls -lh backups/

# Restore from a specific backup
docker compose exec -T database psql -U mms_user material_management < backups/mms_backup_20250512_020000.sql

# Verify restore
docker compose exec -T database psql -U mms_user material_management -c "SELECT COUNT(*) FROM \"Material\";"
```

---

## Troubleshooting

### Docker not running
```bash
# Start Docker daemon (Linux)
sudo systemctl start docker

# Or use Docker Desktop (Mac/Windows)
```

### Port already in use
```bash
# Find what's using port 3000
lsof -i :3000

# Or change the port in .env
FRONTEND_PORT=3001
docker compose down
./dev.sh
```

### Database won't connect
```bash
# Check database is running
docker compose ps

# View database logs
docker compose logs database

# Restart database
docker compose restart database
```

### npm modules not syncing
```bash
# Rebuild without cache
docker compose build --no-cache backend frontend

# Restart
docker compose down
./dev.sh
```

### "Permission denied" on dev.sh
```bash
chmod +x ./dev.sh
```

---

## Team Access (Network Deployment)

If deploying on a shared company server:

### Step 1: Get Server IP
```bash
hostname -I
# Example: 192.168.1.50
```

### Step 2: Update .env for Network Access
```bash
# .env
FRONTEND_URL=http://192.168.1.50:3000
BACKEND_URL=http://192.168.1.50:5000
```

### Step 3: Share with Team
```
Frontend: http://192.168.1.50:3000
Backend API: http://192.168.1.50:5000/api-docs
Credentials: admin / Password123! (or custom - see below)
```

### Step 4: (Optional) Change Default Password
See "Update seed file with company-specific defaults" in DEPLOYMENT_SETUP.md

---

## Monitoring & Health Checks

### Check Service Health

```bash
# All services
docker compose ps

# Backend health
curl http://localhost:5000/health

# Frontend (should return HTML)
curl http://localhost:3000 | head -20
```

### View Recent Errors
```bash
docker compose logs backend | tail -100 | grep -i error
docker compose logs frontend | tail -100 | grep -i error
```

---

## Maintenance

### Monthly Tasks
- [ ] Backup database (`./backup.sh`)
- [ ] Check for software updates
- [ ] Review audit logs for anomalies
- [ ] Test database restore procedure

### Quarterly Tasks
- [ ] Full system backup (including .env)
- [ ] Security audit
- [ ] Performance review

---

## Security Notes (Internal Use)

✅ This setup is safe for **internal company networks**.

⚠️ **DO NOT expose to public internet** without:
- HTTPS/TLS (requires reverse proxy like nginx)
- VPN access (don't expose directly)
- Firewall rules (restrict by IP)

For network access, secure with:
```bash
# Option 1: VPN-only access
# Configure firewall to block external access
ufw allow from 192.168.1.0/24  # Your company subnet
ufw deny from 0.0.0.0/0         # Block everyone else

# Option 2: Behind reverse proxy with HTTPS
# Use nginx + Let's Encrypt (see DEPLOYMENT_ADVANCED.md)
```

---

## Support

If you encounter issues:

1. Check Docker containers: `docker compose ps`
2. View logs: `docker compose logs -f`
3. Review .env file: `cat .env | grep -v "^#"`
4. Restart services: `docker compose down && ./dev.sh`

For detailed technical info, see:
- Backend README: `backend/README.md`
- Frontend README: `frontend/README.md`
- API Docs: http://localhost:5000/api-docs (when running)
