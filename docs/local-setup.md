# Local Setup (Windows)

This is the exact setup used to run RaktaSetu on this machine.

## What you need

| Component | Purpose | Status on this machine |
| --- | --- | --- |
| Node.js 20+ | API + web | installed via `winget` |
| PostgreSQL 16+ | database | PostgreSQL 18 already installed (`C:\Program Files\PostgreSQL\18`) |
| Redis-compatible server | cache, queues, realtime adapter | required (Memurai or Redis for Windows) |
| Flutter SDK | mobile app (optional) | not installed |

No Docker is required.

## 1. Database

The pre-installed PostgreSQL service on port 5432 uses an unknown password and
we are not elevated, so we run an isolated cluster as the current user:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/dev-db.ps1 start
```

This initialises `%LOCALAPPDATA%\raktasetu\pgdata` (trust auth, dev only),
starts it on port **5433** and creates the `raktasetu` database.
Connection string:

```
postgresql://raktasetu:raktasetu@127.0.0.1:5433/raktasetu?schema=public
```

Stop it with `scripts/dev-db.ps1 stop`.

## 2. Redis

Any Redis 7-compatible server works. On this machine Memurai's MSI required
administrator rights, so we installed the portable Redis 8 for Windows build:

```powershell
winget install --id taizod1024.redis-windows-fork -e
```

The package has no service. Start it from its package directory:

```powershell
$redis = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Recurse -Filter redis-server.exe | Select-Object -First 1
& $redis.FullName --port 6379 --bind 127.0.0.1 --dir "$env:LOCALAPPDATA\raktasetu\redis"
```

Confirm with `redis-cli ping` → `PONG`.

## 3. Environment

`.env` is already created from `.env.example` with the local database URL and
generated dev secrets. Key values:

```
NODE_ENV=development
DATABASE_URL=postgresql://raktasetu:raktasetu@127.0.0.1:5433/raktasetu?schema=public
REDIS_URL=redis://127.0.0.1:6379
CENTRAL_ISSUER=
CENTRAL_JWKS_URI=
```

Keep `CENTRAL_JWKS_URI` empty for local development: the API then verifies
HS256 dev tokens. In production it must point at the central identity JWKS.

## 4. Install, migrate, seed

```powershell
# npm.ps1 may be blocked by the execution policy on this machine:
Set-ExecutionPolicy -Scope Process Bypass
# or call npm.cmd instead of npm
npm.cmd install
npm.cmd run db:generate
npm.cmd run db:migrate -- --name init
npm.cmd run db:seed
```

Prisma runs from `packages/database` and reads `.env` from that directory, so
`packages/database/.env` must contain `DATABASE_URL` and `DIRECT_DATABASE_URL`
(copied from the root `.env`).

Apply the hardening SQL (append-only triggers, eligibility view, request
sequence, indexes) and the optional RLS policies:

```powershell
$env:PGPASSWORD = 'raktasetu'
psql -h 127.0.0.1 -p 5433 -U raktasetu -d raktasetu -f packages/database/sql/001_hardening.sql
psql -h 127.0.0.1 -p 5433 -U raktasetu -d raktasetu -f packages/database/sql/002_rls.sql
```

`psql.exe` lives in `C:\Program Files\PostgreSQL\18\bin` if it is not on PATH.

## 5. Run

```powershell
npm run dev:api    # http://localhost:4000/api/v1 (Swagger /api/docs)
npm run dev:web    # http://localhost:3000
```

Open http://localhost:3000, sign in at `/login` with a seeded identity
(Super Admin, Blood Bank Owner, Inventory Staff, Hospital Admin, City Admin,
Donor, Patient) and explore the portals.

## 6. Mobile (optional)

```powershell
cd apps/mobile
flutter create --platforms=android,ios --org in.raktasetu .
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1
```

## Troubleshooting

- **Port 5433 in use** – another cluster is running; `scripts/dev-db.ps1 status`.
- **Redis ECONNREFUSED** – the API retries the connection; start Redis before using queues or realtime.
- **Prisma P1001** – check that the local cluster is running and the `.env` URL matches port 5433.
- **Killed terminals** – the PostgreSQL server keeps running as a background process; stop it with the script.
