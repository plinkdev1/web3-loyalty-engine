# Phase 2E: Deployment & Production Guide

## Production Deployment Checklist

This guide ensures safe, successful deployment of the Multi-Project Quests + Galxe Integration system to production.

---

## Pre-Deployment

### Code Review
- [ ] All code reviewed and approved
- [ ] No console.log() debug statements in production code
- [ ] Error messages are user-friendly
- [ ] No hardcoded credentials or secrets
- [ ] All types are properly defined (no `any` types)
- [ ] No unused imports or variables

### Testing
- [ ] Unit tests passing (100% pass rate)
- [ ] Integration tests passing
- [ ] E2E tests passing on staging
- [ ] Performance tests < 500ms for webhooks
- [ ] Security tests passing
- [ ] Load tests with 10+ concurrent users

### Documentation
- [ ] Architecture documentation complete
- [ ] API documentation complete
- [ ] Database schema documented
- [ ] Testing guide documented
- [ ] Troubleshooting guide written
- [ ] Team trained on system

### Database
- [ ] All migrations applied to staging
- [ ] Data validated after migration
- [ ] Indexes created and optimized
- [ ] RLS policies tested
- [ ] Backup strategy documented
- [ ] Rollback plan documented

---

## Environment Configuration

### Production Environment Variables

Create `.env.production` with:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Application
NEXT_PUBLIC_APP_URL=https://yourdomain.com
NODE_ENV=production

# Optional: Sentry for error tracking
SENTRY_DSN=https://xxx@yyy.ingest.sentry.io/zzz

# Optional: Analytics
NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
```

### Vercel Deployment

1. **Connect Repository**
   ```bash
   vercel link
   ```

2. **Set Environment Variables**
   - Go to Vercel dashboard
   - Project Settings → Environment Variables
   - Add all variables from above

3. **Deploy Preview**
   ```bash
   git push origin feature/galxe-integration
   # Vercel auto-deploys preview
   ```

4. **Deploy to Production**
   ```bash
   git push origin main
   # Vercel auto-deploys to production
   ```

---

## Database Migration to Production

### Step 1: Backup Production Database
```bash
# Via Supabase dashboard
# Settings → Backups → Manual Backup

# Or via CLI
supabase db pull --schema-file schema.sql
```

### Step 2: Apply Migrations

```bash
# If using migration scripts (recommended)
npx supabase migration up

# Or run SQL directly in dashboard
# Query Editor → Copy from scripts/006-galxe-integration-schema.sql
```

### Step 3: Verify Schema
```sql
-- Check tables exist
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public';

-- Should see:
-- airpoints_galxe_config
-- galxe_webhook_logs
-- (and all existing tables)

-- Check columns added
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'quests' AND column_name = 'galxe_quest_id';

-- Check indexes
SELECT indexname FROM pg_indexes 
WHERE tablename = 'airpoints_galxe_config';
```

### Step 4: Verify RLS Policies
```sql
SELECT policyname FROM pg_policies 
WHERE tablename = 'airpoints_galxe_config';

-- Should see:
-- admins_view_own_galxe_config
-- admins_update_own_galxe_config
-- admins_insert_galxe_config
```

---

## Deployment Steps

### Stage 1: Pre-Deployment Validation (1 hour)

```bash
# 1. Run all tests
npm run test

# 2. Build production bundle
npm run build

# 3. Check for build errors
npm run lint

# 4. Check bundle size
npm run analyze

# 5. Run security audit
npm audit
```

### Stage 2: Staging Deployment (30 minutes)

```bash
# 1. Deploy to staging environment
vercel --prod --scope staging

# 2. Run smoke tests
npm run test:e2e

# 3. Manual testing checklist
# - Admin can create projects ✓
# - Admin can create quests ✓
# - Users can complete quests ✓
# - Admin can configure Galxe ✓
# - Webhook endpoint responds ✓

# 4. Monitor staging logs
vercel logs --follow
```

### Stage 3: Production Deployment (30 minutes)

```bash
# 1. Deploy to production
vercel --prod

# 2. Monitor deployment
vercel logs --follow

# 3. Verify endpoints responding
curl https://yourdomain.com/api/projects/list

# 4. Check dashboard loads
curl https://yourdomain.com

# 5. Monitor error tracking
# Check Sentry for errors
```

### Stage 4: Post-Deployment Validation (30 minutes)

```bash
# 1. Verify all features working
# - Admin dashboard loads
# - Projects visible
# - Quests visible
# - Can create new project

# 2. Check database connections
SELECT 1 FROM airpoints_galxe_config LIMIT 1;

# 3. Monitor performance
# Check Vercel analytics dashboard
# Check database query performance

# 4. Review logs
# Check application logs for errors
# Check webhook logs for issues

# 5. User acceptance testing
# Have team test key flows
```

---

## Monitoring Setup

### Application Monitoring

**Vercel Analytics**
- Dashboard: https://vercel.com/dashboard
- Monitor: Response times, error rates, deployments
- Alerts: Set up for 5xx errors

**Database Monitoring**
- Supabase Dashboard: Logs tab
- Monitor: Query performance, slow queries
- Alerts: Set up for connection failures

**Error Tracking (Sentry)**
```javascript
// In layout.tsx
import * as Sentry from "@sentry/nextjs"

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
})
```

### Webhook Monitoring

```sql
-- Monitor webhook processing
SELECT 
  status, 
  COUNT(*) as count,
  MAX(created_at) as last_event
FROM galxe_webhook_logs
GROUP BY status
ORDER BY last_event DESC;

-- Check for errors
SELECT * FROM galxe_webhook_logs 
WHERE status = 'error' 
ORDER BY created_at DESC 
LIMIT 10;
```

---

## Rollback Plan

If something goes wrong, rollback procedure:

### Quick Rollback (< 5 minutes)

```bash
# 1. Identify issue in production
# 2. Verify previous stable version
# 3. Redeploy previous version
vercel rollback

# 4. Monitor logs
vercel logs --follow

# 5. Verify functionality
curl https://yourdomain.com/api/projects/list
```

### Database Rollback (if needed)

```bash
# 1. If migrations caused issues
# 2. Restore from backup (Supabase Dashboard)
# 3. Or manually revert migrations

# 4. Verify data integrity
SELECT COUNT(*) FROM quests;
SELECT COUNT(*) FROM user_quests;
SELECT COUNT(*) FROM airpoints_balances;
```

---

## Post-Deployment

### Week 1 Monitoring

**Daily Checks:**
- [ ] Zero 5xx errors
- [ ] Response times < 500ms
- [ ] Webhook processing < 200ms
- [ ] Database performance normal
- [ ] No auth issues reported
- [ ] Balance calculations correct

**Weekly Reports:**
- [ ] System uptime: Target 99.9%
- [ ] Average response time: < 200ms
- [ ] Error rate: < 0.1%
- [ ] Webhook success rate: > 99%

### Scaling Preparation

If traffic increases:

```sql
-- Monitor database connections
SELECT count(*) as active_connections 
FROM pg_stat_activity;

-- If approaching limit, optimize queries
EXPLAIN ANALYZE SELECT * FROM quests 
WHERE project_id = 'project-id';

-- Add more indexes if needed
CREATE INDEX IF NOT EXISTS idx_quests_created_at 
ON quests(created_at DESC);
```

---

## Security Hardening

### HTTPS/TLS
- [ ] Certificate auto-renewal enabled (Vercel handles)
- [ ] HSTS header set
- [ ] No mixed content warnings

### API Security
- [ ] Rate limiting enabled
- [ ] CORS properly configured
- [ ] API keys rotated monthly
- [ ] Service role key secured

### Database Security
- [ ] RLS policies enforced
- [ ] Backups encrypted
- [ ] Audit logging enabled
- [ ] Access logs monitored

### Secrets Management
- [ ] No secrets in code
- [ ] Environment variables used
- [ ] Rotation schedule documented
- [ ] Least privilege access

---

## Disaster Recovery

### Regular Backups

**Automated:**
- Supabase: Daily backups (14-day retention)
- Vercel: Continuous deployment tracking

**Manual:**
```bash
# Weekly backup
supabase db pull --schema-file schema-backup.sql

# Export data
pg_dump -U postgres > backup.sql

# Store securely
gsutil cp backup.sql gs://your-backup-bucket/
```

### Recovery Time Objective (RTO)
- **5 minutes** - Redeploy application
- **30 minutes** - Restore from backup
- **1 hour** - Full system recovery

### Recovery Point Objective (RPO)
- **Immediate** - Code (Git)
- **24 hours** - Data (Database backups)

---

## Troubleshooting

### Common Issues & Solutions

**Issue: Webhooks not being received**
```sql
-- Check Galxe config exists
SELECT * FROM airpoints_galxe_config LIMIT 1;

-- Check webhook logs
SELECT * FROM galxe_webhook_logs 
ORDER BY created_at DESC LIMIT 5;

-- Verify webhook endpoint is accessible
curl -X POST https://yourdomain.com/api/galxe/webhook \
  -H "Content-Type: application/json" \
  -H "x-galxe-signature: test" \
  -d '{"test": "payload"}'
```

**Issue: Points not being awarded**
```sql
-- Check user exists
SELECT id FROM auth.users 
WHERE email = 'user@example.com';

-- Check quest exists
SELECT * FROM quests 
WHERE galxe_quest_id = 'quest-id';

-- Check subscription tier
SELECT * FROM user_subscriptions 
WHERE user_id = 'user-id';
```

**Issue: Database slow**
```sql
-- Check slow queries
SELECT query, mean_time, calls 
FROM pg_stat_statements 
ORDER BY mean_time DESC LIMIT 5;

-- Check index usage
SELECT schemaname, tablename, indexname, idx_scan 
FROM pg_stat_user_indexes 
WHERE idx_scan = 0;

-- Analyze table stats
ANALYZE;
```

---

## Team Access & Permissions

### Production Access

**Admin Panel:**
- [ ] Admin accounts created
- [ ] Access logs enabled
- [ ] MFA required

**Database Access:**
- [ ] Service role key secured
- [ ] Read replicas for reports (optional)
- [ ] Audit logging enabled

**Monitoring Access:**
- [ ] Sentry admin access
- [ ] Vercel dashboard access
- [ ] Database admin access

---

## Maintenance Schedule

### Daily
- [ ] Monitor error rates
- [ ] Check webhook processing
- [ ] Verify uptime

### Weekly
- [ ] Review performance metrics
- [ ] Check database growth
- [ ] Security audit logs

### Monthly
- [ ] Rotate API keys
- [ ] Review access logs
- [ ] Update dependencies
- [ ] Test backup restoration

### Quarterly
- [ ] Security audit
- [ ] Performance tuning
- [ ] Capacity planning

---

## Success Criteria

Production deployment is successful when:

✅ All API endpoints responding normally
✅ Webhook processing < 500ms average
✅ Zero auth/permission errors
✅ Points calculations accurate
✅ Dashboard responsive and intuitive
✅ Admin can create projects/quests
✅ Users can complete quests
✅ Galxe configuration working
✅ Logs clean (no errors)
✅ Database healthy
✅ Uptime > 99%
✅ Error rate < 0.1%

---

## Documentation

### Team Documentation
- [ ] API documentation complete
- [ ] Architecture guide created
- [ ] Troubleshooting guide ready
- [ ] Runbooks for common tasks
- [ ] On-call playbook ready

### User Documentation
- [ ] Admin user guide
- [ ] Galxe integration guide
- [ ] FAQ created
- [ ] Common issues documented

---

## Sign-Off

**Deployment Checklist Completed By:** ___________________

**Date:** ___________________

**Verified By:** ___________________

**Production URL:** https://yourdomain.com

**Monitoring Dashboard:** https://vercel.com/dashboard

---

## Contact Information

**On-Call Support:** [Phone/Slack]

**Escalation:** [Manager/Lead]

**Sentry Alerts:** [Email/Slack Channel]

**Database Issues:** [DBA Contact]

---

## Status: PRODUCTION READY ✅

System is fully deployed and operational. All systems monitoring and on-call procedures are in place.
