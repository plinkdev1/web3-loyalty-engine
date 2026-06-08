# Loyalty API - Scope Complete (Prompt 1.1)

**Feature:** Loyalty API & Partner Integration (Feature 1 of 7)  
**Status:** Scoping Complete ✓  
**Date:** February 2026

---

## Deliverables

### Documentation Created

1. **`/docs/loyalty-api.md`** (503 lines)
   - Complete architecture overview
   - Database schema (4 new tables)
   - 8 API endpoint specifications
   - Authentication & security model
   - Rate limiting design
   - Integration examples
   - Revenue model

2. **`/docs/loyalty-partner-guide.md`** (358 lines)
   - Quick start guide (5 minutes)
   - API reference with examples
   - Code samples (JavaScript, Python)
   - Error handling best practices
   - Testing checklist
   - Security guidelines

---

## Key Decisions Made

### Airpoints as Points System (Not Token)

- **Airpoints = loyalty points** that can be redeemed for tokens, items, RWA, etc.
- Partners award Airpoints for user actions in their dApps
- Points are **centrally managed** in Airpoints Master Dashboard
- Users can later **convert/redeem** points through separate features (Features 2, 6, 7)

### Partner Authentication Model

- **Bearer token** authentication with `partner_key`
- Admin-generated API keys with secure secret storage (bcrypt hashed)
- No OAuth in initial scope (future enhancement)

### Rate Limiting

- **Per-partner limits** (default 60 requests/minute)
- Sliding window implementation using database table
- Upgradeable for enterprise partners

---

## Database Schema Summary

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `loyalty_partners` | Partner registry | partner_name, partner_key, api_secret, rate_limit |
| `loyalty_transactions` | Activity log | user_id, partner_id, points_amount, action_type |
| `loyalty_api_logs` | Audit trail | endpoint, response_status, response_time_ms |
| `loyalty_rate_limits` | Rate tracking | partner_id, minute_bucket, request_count |

---

## API Endpoints Summary

| Endpoint | Method | Purpose | Auth |
|----------|--------|---------|------|
| `/api/loyalty/earn` | POST | Award points | Partner |
| `/api/loyalty/spend` | POST | Deduct points | Partner |
| `/api/loyalty/balance` | GET | Check balance | Partner |
| `/api/loyalty/history` | GET | Transaction log | Partner |
| `/api/admin/loyalty/partners` | GET | List partners | Admin |
| `/api/admin/loyalty/partners` | POST | Create partner | Admin |
| `/api/admin/loyalty/partners/:id` | PUT | Update partner | Admin |
| `/api/admin/loyalty/stats` | GET | Analytics | Admin |

---

## Integration Flow

```
1. Admin creates partner → API key generated
2. Partner integrates API → Awards points on user actions
3. User earns points → Balance updated in Airpoints Master
4. User views activity → Transaction history in dashboard
5. Admin monitors → Partner analytics & API usage stats
```

---

## Next Steps

- **Prompt 1.2**: Backend implementation
  - Create database migration script (`009-loyalty-api-schema.sql`)
  - Build 8 API routes
  - Implement rate limiting logic
  - Add RLS policies

- **Prompt 1.3**: Frontend implementation
  - Admin partner management UI (`admin-loyalty-partners.tsx`)
  - User transaction history view
  - Analytics dashboard for partner activity

- **Prompt 1.4**: Documentation
  - Finalize partner onboarding docs
  - Create API reference UI component
  - Add troubleshooting guide

- **Prompt 1.5**: Testing & verification
  - Manual testing with mock partner
  - Rate limit testing
  - Error handling verification

---

## Dependencies

### Existing Tables Referenced

- `auth.users` (user_id foreign key)
- `airpoints_roles` (admin verification)
- `user_balances` (points balance updates)
- `airpoints_transactions` (optional integration for unified ledger)

### No Breaking Changes

- All new tables and endpoints
- No modifications to existing features
- Fully backwards compatible

---

**Prompt 1.1 Complete ✓**  
**Ready for Prompt 1.2: Backend Implementation**
