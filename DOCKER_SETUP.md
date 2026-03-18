# Docker Setup Guide - Material Management System

This guide explains how to run the Material Management System using Docker containers. Docker eliminates environment differences and simplifies team collaboration across different networks and machines.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Architecture](#architecture)
- [Configuration](#configuration)
- [Development Workflow](#development-workflow)
- [Production Deployment](#production-deployment)
- [Troubleshooting](#troubleshooting)
- [Useful Commands](#useful-commands)

---

## Prerequisites

You need Docker and Docker Compose installed on your machine:

### Windows
- **Docker Desktop**: https://www.docker.com/products/docker-desktop
- Includes Docker and Docker Compose
- Requires WSL 2 (Windows Subsystem for Linux 2)

### Mac
- **Docker Desktop**: https://www.docker.com/products/docker-desktop
- Includes Docker and Docker Compose

### Linux
```bash
# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

**Verify installation:**
```bash
docker --version
docker-compose --version
```

---

## Quick Start

### 1. Clone the Repository
```bash
git clone https://github.com/st4rboy1/Material-Management-System.git
cd Material-Management-System
```

### 2. Configure Environment (Optional)
```bash
# Copy the Docker environment file
cp .env.docker .env

# Edit if needed (usually defaults are fine)
# nano .env  # or use your editor
```

### 3. Start All Services
```bash
docker-compose up
```

**That's it!** 🎉

The application will be available at:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **API Docs**: http://localhost:5000/api-docs
- **Database**: localhost:5432

### 4. Stop Services
```bash
# Stop containers (data persists)
docker-compose down

# Stop and remove volumes (data deleted)
docker-compose down -v
```

---

## Architecture

The Docker setup consists of three containers:

```
┌─────────────────────────────────────────┐
│      Docker Network (mms-network)       │
├─────────────────────────────────────────┤
│                                         │
│  ┌──────────────┐                       │
│  │   Frontend   │                       │
│  │   Port 3000  │◄──────┐              │
│  └──────────────┘       │              │
│                         │ HTTP         │
│  ┌──────────────┐       │              │
│  │   Backend    │◄──────┴──────┐      │
│  │   Port 5000  │              │      │
│  └──────────────┘              │      │
│         │                       │      │
│         │ PostgreSQL           │      │
│         ▼                       │      │
│  ┌──────────────┐              │      │
│  │  Database    │           (You)    │
│  │  Port 5432   │                    │
│  └──────────────┘                    │
│                                      │
└──────────────────────────────────────┘
```

### Container Details

| Container | Image | Purpose | Port |
|-----------|-------|---------|------|
| **database** | postgres:15-alpine | PostgreSQL Database | 5432 |
| **backend** | Custom (node:20-alpine) | Express API Server | 5000 |
| **frontend** | Custom (node:20-alpine) | React Application | 3000 |

### Volume Management

- **postgres_data**: Persists database between restarts
- **backend source**: (optional) Mounts source for hot-reload in development
- **frontend source**: (optional) Mounts source for hot-reload in development

---

## Configuration

### Environment Variables

Edit the `.env` file to customize:

```env
# Database
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=material_management
DB_PORT=5432

# Backend
API_PORT=5000
NODE_ENV=production
FRONTEND_URL=http://localhost:3000

# Frontend
FRONTEND_PORT=3000
VITE_API_URL=http://localhost:5000/api

# JWT
JWT_SECRET=your_super_secret_jwt_key_change_in_production
JWT_EXPIRES_IN=7d

# Email (optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
```

### Port Configuration

If ports 3000 or 5000 are already in use, change them:

```env
# Use different ports
API_PORT=5001
FRONTEND_PORT=3001

# Then access app at:
# http://localhost:3001
```

### Network Access (Team Collaboration)

For team members to access the app on the **same network**, use your machine's IP:

**Find your local IP:**
```bash
# Windows
ipconfig

# Mac/Linux
ifconfig
```

**Update `.env`:**
```env
# Replace with your actual machine IP
FRONTEND_URL=http://192.168.68.126:3000
VITE_API_URL=http://192.168.68.126:5000/api
```

**Team members access via:**
```
http://192.168.68.126:3000
```

---

## Development Workflow

### Development Mode with Hot Reload

The `docker-compose.yml` includes volume mounts for source code hot-reloading:

```bash
# Start with development settings
NODE_ENV=development docker-compose up
```

Your changes are reflected immediately without rebuilding containers.

### Running Migrations

Migrations run automatically on container startup. To manually run:

```bash
# Execute migration in backend container
docker-compose exec backend npx prisma migrate deploy
```

### Seeding Data

```bash
# Execute seed script in backend container
docker-compose exec backend npm run seed
```

### Accessing Database

```bash
# Connect to PostgreSQL inside the container
docker-compose exec database psql -U postgres -d material_management
```

Or use Prisma Studio:
```bash
docker-compose exec backend npm run db:studio
```

### Viewing Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
docker-compose logs -f database
```

### Rebuilding Containers

If you change dependencies (package.json), rebuild:

```bash
# Rebuild without cache
docker-compose build --no-cache

# Rebuild and start
docker-compose up --build
```

---

## Production Deployment

### Building for Production

```bash
# Build images with production settings
NODE_ENV=production docker-compose build
```

### Security Checklist

Before deploying to production:

- [ ] Change `JWT_SECRET` to a strong random key
- [ ] Update `NODE_ENV=production`
- [ ] Set secure `DB_PASSWORD`
- [ ] Configure SMTP for email if needed
- [ ] Use a reverse proxy (Nginx) in front of containers
- [ ] Enable HTTPS/TLS
- [ ] Set up proper database backups
- [ ] Configure health checks (already included)

### Example Production docker-compose.yml

```yaml
version: '3.9'

services:
  database:
    # ... (same as development)
    restart: always
    
  backend:
    # ... (same as development)
    environment:
      NODE_ENV: production
      # ... other vars
    restart: always
    
  frontend:
    # ... (same as development)
    restart: always

volumes:
  postgres_data:
    # Consider using external volume or cloud storage
```

### Deploying to Cloud

Popular options:

- **AWS ECS** - use docker-compose for convenience
- **DigitalOcean App Platform** - automatic from GitHub
- **Heroku** - Docker support available
- **Azure Container Instances** - serverless containers
- **Render** - simple deployment from git

---

## Troubleshooting

### "Port already in use"

**Error:** `docker: Error response from daemon: Ports are not available`

**Solution:** Change ports in `.env`:
```env
API_PORT=5001
FRONTEND_PORT=3001
```

### "Database connection failed"

**Error:** `Error: connect ECONNREFUSED 127.0.0.1:5432`

**Solution:** Ensure database container is healthy:
```bash
docker-compose ps
# Should show database container as "healthy"

# Check database logs:
docker-compose logs database
```

### "Frontend can't reach backend"

**Error:** `ERR_NAME_NOT_RESOLVED` or CORS errors

**Solutions:**
1. Verify backend container is healthy: `docker-compose ps`
2. Check CORS in backend `.env`: `FRONTEND_URL=http://localhost:3000`
3. Verify `VITE_API_URL` in frontend: `VITE_API_URL=http://localhost:5000/api`
4. Rebuild and restart: `docker-compose down && docker-compose up --build`

### "Out of disk space"

**Solution:** Clean up Docker resources:
```bash
# Remove stopped containers
docker container prune

# Remove unused images
docker image prune

# Remove unused volumes
docker volume prune

# Nuclear option (removes everything)
docker system prune -a --volumes
```

### Containers keep restarting

**Check the logs:**
```bash
docker-compose logs backend
docker-compose logs frontend
docker-compose logs database
```

**Common issues:**
- Database not ready → check `depends_on` and health checks
- Missing environment variables → verify `.env` file
- Port conflicts → check `docker-compose ps`

---

## Useful Commands

### Container Management

```bash
# Start containers (foreground, shows logs)
docker-compose up

# Start containers (background)
docker-compose up -d

# Stop containers
docker-compose down

# Remove containers and volumes
docker-compose down -v

# View running containers
docker-compose ps

# View logs
docker-compose logs -f

# Tail specific service
docker-compose logs -f backend
```

### Executing Commands

```bash
# Run command in running container
docker-compose exec backend npm run seed
docker-compose exec frontend npm run build
docker-compose exec database psql -U postgres

# Execute one-off container
docker-compose run --rm backend npm test
```

### Building Images

```bash
# Build all images
docker-compose build

# Build without cache
docker-compose build --no-cache

# Build specific service
docker-compose build backend
```

### Debugging

```bash
# Interactive shell in container
docker-compose exec backend sh
docker-compose exec frontend sh
docker-compose exec database bash

# Inspect container
docker inspect <container_id>

# View resource usage
docker stats

# Check network connectivity
docker-compose exec backend ping frontend
docker-compose exec backend wget -O- http://frontend:3000
```

---

## Comparison: Before vs After Docker

| Aspect | Before Docker | With Docker |
|--------|---------------|------------|
| **Setup Time** | 30+ minutes | 2 minutes |
| **Database Setup** | Laragon + manual config | Automatic |
| **IP Configuration** | Hardcoded per network | Automatic |
| **Team Onboarding** | Complex docs | `docker-compose up` |
| **Cross-Network** | Manual IP updates | One `.env` file |
| **Consistency** | Environment differences | Identical everywhere |
| **Deployment** | Complex setup | Direct deployment |
| **Scaling** | Manual | Easy orchestration |

---

## Additional Resources

- [Docker Documentation](https://docs.docker.com/)
- [Docker Compose Documentation](https://docs.docker.com/compose/)
- [PostgreSQL Docker Image](https://hub.docker.com/_/postgres)
- [Node.js Docker Image](https://hub.docker.com/_/node)

---

## Next Steps

1. ✅ Install Docker Desktop
2. ✅ Run `docker-compose up`
3. ✅ Access app at http://localhost:3000
4. ✅ Login with test credentials
5. ✅ Celebrate! 🎉

For questions or issues, check Troubleshooting section or create an issue on GitHub.
