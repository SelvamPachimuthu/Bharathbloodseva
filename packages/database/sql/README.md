# Run as the migration/owner role after `prisma migrate deploy`.
# Usage:
#   psql "$DIRECT_DATABASE_URL" -f sql/001_hardening.sql
#   psql "$DIRECT_DATABASE_URL" -f sql/002_rls.sql
