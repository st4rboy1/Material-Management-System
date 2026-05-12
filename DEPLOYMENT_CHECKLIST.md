# MMS Deployment Checklist

Use this checklist before deploying to your company's server.

## Pre-Deployment (One-Time Setup)

- [ ] **Clone Repository**
  ```bash
  git clone git@github.com:st4rboy1/Material-Management-System.git
  cd Material-Management-System
  ```

- [ ] **Generate Secure Secrets**
  ```bash
  JWT_SECRET=$(openssl rand -base64 32)
  POSTGRES_PASSWORD=$(openssl rand -base64 24)
  echo "JWT_SECRET=$JWT_SECRET"
  echo "POSTGRES_PASSWORD=$POSTGRES_PASSWORD"
  ```

- [ ] **Create .env File**
  ```bash
  cat > .env << 'EOF'
  JWT_SECRET=<paste-generated-value>
  POSTGRES_PASSWORD=<paste-generated-value>
  POSTGRES_USER=mms_user
  DB_NAME=material_management
  DB_PORT=5432
  API_PORT=5000
  FRONTEND_PORT=3000
  BACKEND_URL=http://localhost:5000
  NODE_ENV=development
  LOG_LEVEL=info
  EOF
  ```

- [ ] **Verify .env is Secure**
  ```bash
  cat .env | head -3  # Should show random values, not defaults
  ```

- [ ] **Customize Default Users (Optional)**
  ```bash
  ./scripts/update-seed.sh
  # Or manually edit: backend/src/database/seed.js
  ```

- [ ] **Make Scripts Executable**
  ```bash
  chmod +x ./dev.sh scripts/*.sh
  ```

- [ ] **Test on Development Machine**
  ```bash
  ./dev.sh
  # Wait for all services to start
  # Test: http://localhost:3000
  ```

## First-Time Deployment

- [ ] **Infrastructure Ready**
  - [ ] Docker and Docker Compose installed
  - [ ] At least 4GB RAM free
  - [ ] At least 10GB disk space available
  - [ ] Network connectivity verified

- [ ] **Start Services**
  ```bash
  ./dev.sh
  ```
  
- [ ] **Wait for Initialization**
  - Watch for: `✓ All services are running!`
  - Takes ~2-3 minutes on first run (building images)

- [ ] **Verify All Services**
  ```bash
  # Check containers
  docker compose ps
  
  # Should show:
  # - frontend running (port 3000)
  # - backend running (port 5000)
  # - database running (port 5432)
  ```

- [ ] **Test Frontend**
  - Visit http://localhost:3000
  - Login with: admin / Password123!
  - Verify dashboard loads

- [ ] **Test Backend API**
  - Visit http://localhost:5000/api-docs
  - Should show Swagger API documentation

- [ ] **Test Database Connection**
  ```bash
  docker compose exec database psql -U mms_user -d material_management -c "SELECT COUNT(*) FROM \"Material\";"
  ```

## Daily Operations

- [ ] **Create Daily Backup** (Every morning or before major changes)
  ```bash
  ./scripts/backup.sh
  ```

- [ ] **Monitor Services**
  ```bash
  docker compose ps
  # All services should show "Up"
  
  docker compose logs -f  # View live logs
  ```

- [ ] **Check Application Health**
  ```bash
  curl http://localhost:5000/health
  curl http://localhost:3000
  ```

## Weekly Tasks

- [ ] **Review Audit Logs**
  - Check for suspicious activity
  - Note any errors in backend logs

- [ ] **Backup Database**
  ```bash
  ./scripts/backup.sh
  ```

- [ ] **Verify Backups**
  ```bash
  ls -lh backups/
  # Should see recent backup files
  ```

- [ ] **Test Restore Procedure** (Monthly)
  ```bash
  # Don't run in production!
  # Create test copy first: cp docker-compose.yml docker-compose.test.yml
  ./scripts/restore.sh backups/mms_backup_<timestamp>.sql
  ```

## Monthly Maintenance

- [ ] **Update Documentation**
  - [ ] Admin contact info
  - [ ] Deployment location
  - [ ] Backup procedures

- [ ] **Security Check**
  - [ ] Verify .env is not committed to git
  - [ ] Check .gitignore includes .env, backups/
  - [ ] Verify only admins have SSH access

- [ ] **Database Maintenance**
  ```bash
  # Check database size
  docker compose exec database psql -U mms_user -d material_management -c "SELECT pg_size_pretty(pg_database_size('material_management'));"
  
  # Cleanup old audit logs (if needed)
  # See: DEPLOYMENT.md for details
  ```

- [ ] **Dependency Updates** (Optional)
  ```bash
  git pull origin main
  docker compose build --no-cache
  ./dev.sh
  ```

## Emergency Procedures

### Service Won't Start
```bash
# Check logs
docker compose logs backend | tail -50
docker compose logs database | tail -50

# Try restart
docker compose down
./dev.sh

# Last resort: full reset
docker compose down -v
./dev.sh  # Will recreate all containers and data
```

### Database Corrupt/Lost
```bash
# Restore from backup
./scripts/restore.sh backups/mms_backup_<latest>.sql

# If no backup, reset to default
docker compose down -v
./dev.sh  # Recreates with seed data
```

### Port Already in Use
```bash
# Find what's using the port
lsof -i :3000  # For frontend
lsof -i :5000  # For backend

# Either kill the process or change port in .env
# Change port in .env, then:
docker compose down
./dev.sh
```

### Out of Disk Space
```bash
# Check usage
df -h

# Cleanup old Docker images/containers
docker system prune -a --volumes

# If backups are old, remove them
rm backups/mms_backup_*.sql  # Keep last few
```

## Disaster Recovery

### Before Disaster
```bash
# Test backup/restore monthly
./scripts/backup.sh
# Verify file was created and has data
ls -lh backups/ | head -1

# Keep backups on separate machine/cloud storage
rsync -av backups/ user@backup-server:/backups/mms/
```

### After Disaster (Full System Loss)
```bash
# 1. Get backup file from external storage
# 2. Clone fresh repository
git clone git@github.com:st4rboy1/Material-Management-System.git

# 3. Restore .env and backups
# (Copy from your backup location)

# 4. Restore database
./scripts/restore.sh backups/mms_backup_<date>.sql

# 5. Verify
./dev.sh
# Test at http://localhost:3000
```

## Decommissioning

When taking the system offline:

```bash
# 1. Final backup
./scripts/backup.sh

# 2. Archive backups
tar -czf mms_backups_archive_$(date +%Y%m%d).tar.gz backups/

# 3. Stop services
docker compose down

# 4. Remove containers/volumes (after confirming backup)
docker compose down -v

# 5. Archive entire directory
tar -czf mms_final_archive_$(date +%Y%m%d).tar.gz .
```

---

## Reference

| Command | Purpose |
|---------|---------|
| `./dev.sh` | Start all services |
| `docker compose ps` | View running containers |
| `docker compose logs -f` | View live logs |
| `docker compose down` | Stop services (keep data) |
| `docker compose down -v` | Stop services (delete data) |
| `./scripts/backup.sh` | Backup database |
| `./scripts/restore.sh <file>` | Restore from backup |
| `./scripts/update-seed.sh` | Customize default users |

## Troubleshooting Links

- **Full Deployment Guide:** See `DEPLOYMENT.md`
- **Seed Customization:** See `SEED_CUSTOMIZATION.md`
- **Quick Start:** See `QUICK_START.md`
- **Production Audit:** See initial audit report for known issues

---

Last Updated: 2025-05-12
