# VPS Deployment (Full Stack)

Deploys the complete RaktaSetu stack – web, API, worker, PostgreSQL, Redis and a Caddy HTTPS proxy – on one Linux VPS with Docker Compose.

## Requirements

| Item | Minimum | Recommended |
| --- | --- | --- |
| OS | Ubuntu 22.04 / 24.04 | Ubuntu 24.04 LTS |
| CPU / RAM | 2 vCPU / 2 GB + swap | 2 vCPU / 4 GB |
| Disk | 20 GB | 40 GB |
| Network | Public IPv4, ports 22, 80, 443 open | + a domain name |
| Software | Docker Engine + Compose plugin | |

## 1. DNS

**With a domain:** create an `A` record, e.g. `app.example.com → <VPS IPv4>`.

**Without buying a domain:** use sslip.io, which resolves any `<ip>.sslip.io` to that IP:

```
DOMAIN=203.0.113.10.sslip.io
```

Caddy will obtain a Let's Encrypt certificate for it as long as ports 80/443 reach the server.

## 2. Server access and Docker

```bash
ssh user@<vps-ip>
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"   # log out/in afterwards
sudo ufw allow 22/tcp && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp && sudo ufw --force enable
```

## 3. Get the code

```bash
sudo mkdir -p /opt/raktasetu && sudo chown "$USER" /opt/raktasetu
git clone https://github.com/SelvamPachimuthu/Bharathbloodseva.git /opt/raktasetu
cd /opt/raktasetu
```

## 4. Create the production `.env`

`.env` is gitignored and must be created on the server.

```bash
cd /opt/raktasetu
cat > .env <<EOF
# ── Runtime ────────────────────────────────────────────────
NODE_ENV=production
PORT=4000
API_BASE_URL=https://${DOMAIN}
WEB_BASE_URL=https://${DOMAIN}
DOMAIN=${DOMAIN}

# ── Product ───────────────────────────────────────────────
PRODUCT_SLUG=raktasetu
PRODUCT_NAME=RaktaSetu

# ── Data (the compose file overrides these for containers) ─
DATABASE_URL=postgresql://raktasetu:raktasetu@postgres:5432/raktasetu?schema=public
DIRECT_DATABASE_URL=postgresql://raktasetu:raktasetu@postgres:5432/raktasetu?schema=public
REDIS_URL=redis://redis:6379

# ── Identity ──────────────────────────────────────────────
CENTRAL_ISSUER=
CENTRAL_JWKS_URI=
CENTRAL_AUDIENCE=raktasetu
# Demo only: enables the seeded sign-in identities while NODE_ENV=production.
DEMO_LOGIN_ENABLED=true
JWT_LOCAL_SECRET=$(openssl rand -base64 32)
FIELD_ENCRYPTION_KEY=$(openssl rand -base64 32)
CENTRAL_BILLING_WEBHOOK_SECRET=$(openssl rand -hex 24)
PUBLIC_TENANT_SLUG=raktasetu-public

# ── Providers (optional) ─────────────────────────────────
FCM_PROJECT_ID=
SMS_PROVIDER_ENDPOINT=
SMS_API_KEY=
SMTP_HOST=
SENTRY_DSN=
EOF
chmod 600 .env
```

Replace `${DOMAIN}` in the heredoc with the real value before running it (or export it first: `export DOMAIN=203.0.113.10.sslip.io`).

> **Security:** `DEMO_LOGIN_ENABLED=true` lets any visitor sign in as a seeded role, including Super Admin. Use it only with demo data. For real data set it to `false` and configure the central OIDC issuer/JWKS (or a local auth provider).

## 5. Deploy

```bash
cd /opt/raktasetu
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full up -d --build

# one-time demo data
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile seed run --rm seed

# hardening SQL (append-only triggers, eligibility view, sequence, indexes)
docker compose exec -T postgres psql -U raktasetu -d raktasetu < packages/database/sql/001_hardening.sql
docker compose exec -T postgres psql -U raktasetu -d raktasetu < packages/database/sql/002_rls.sql
```

## 6. Verify

```bash
curl -fsS "https://$DOMAIN/api/v1/health"
# {"status":"ok","checks":{"database":"up","redis":"up"}}

docker compose ps
docker compose logs -f api worker web caddy
```

Open `https://$DOMAIN` and sign in with a demo identity.

## 7. Operations

```bash
# update after pushing new code
cd /opt/raktasetu && git pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full up -d --build

# logs / restart / stop
docker compose logs -f
docker compose restart api worker
docker compose down

# database backup
docker compose exec -T postgres pg_dump -U raktasetu raktasetu | gzip > "backup-$(date +%F).sql.gz"
```

Schedule the backup with cron and copy it off the server.

## 8. What runs where

| Container | Role | Host port |
| --- | --- | --- |
| `caddy` | TLS + reverse proxy | 80, 443 |
| `web` | Next.js | 127.0.0.1:3000 |
| `api` | NestJS REST/WebSocket | 127.0.0.1:4000 |
| `worker` | BullMQ processors + schedulers | – |
| `postgres` | PostgreSQL 16 | 127.0.0.1:5434 |
| `redis` | Redis 7 | 127.0.0.1:6380 |

Only Caddy is publicly reachable.

## 9. After deployment

- Point the GitHub repository homepage at the live URL (`gh repo edit --homepage`).
- The GitHub Pages product page can remain as a static overview or be removed.
- Configure the mobile app: `flutter run --dart-define=API_BASE_URL=https://<domain>/api/v1`.
