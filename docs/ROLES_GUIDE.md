# Role Guide - Airpoints Master Dashboard

## Role System Overview

The Airpoints Master Dashboard uses a three-tier role system to control access to features and data:

```
┌─────────────────────────────────────────────────────┐
│                    User Roles                       │
├─────────┬─────────────┬──────────────────────────────┤
│  ADMIN  │   PARTNER   │          USER                │
├─────────┼─────────────┼──────────────────────────────┤
│ Full    │ Brand-      │ Self-service                 │
│ Access  │ scoped      │ access only                  │
└─────────┴─────────────┴──────────────────────────────┘
```

## Admin Role

**Description**: Full system access with administrative capabilities

**Permissions**:
- View all user data
- View all transactions
- Reset user accounts
- Perform bulk actions (earn/redeem multiple users)
- Configure partner settings
- Access system status dashboard
- View audit logs

**Visible Tabs**:
- Dashboard (read-only stats)
- Admin Panel (management functions)
- Test Panel (testing capabilities)

**Database Access**:
- Read all tables
- Write to all tables
- Bypass RLS policies (with explicit policy)

### Admin Features
```
✓ View all users
✓ Reset any user account
✓ Perform bulk earn/redeem
✓ Configure system settings
✓ View system statistics
✓ Access audit logs
```

## Partner Role

**Description**: Limited access scoped to partner's own brand and data

**Permissions**:
- View own brand's statistics
- View own brand's users (partner_id matches)
- Earn/redeem points for own users
- Cannot access other partners' data
- Cannot perform admin functions

**Visible Tabs**:
- Dashboard (own brand stats only)
- Test Panel (limited to own brand)

**Database Access**:
- Read own brand data via RLS
- Write to own brand data via RLS
- Blocked from other partners' data

### Partner Features
```
✓ View own brand stats
✓ View own brand transactions
✓ Earn points for own users
✓ Redeem points for own users
✗ Access other brands
✗ Admin functions
✗ System settings
```

## User Role

**Description**: Self-service access for end users

**Permissions**:
- View own balance
- View own transaction history
- Earn points (when eligible)
- Redeem points (with sufficient balance)
- Cannot access other users' data
- No administrative capabilities

**Visible Tabs**:
- Dashboard (own balance and history only)

**Database Access**:
- Read own user record only
- Read own transaction history only
- Cannot access other users

### User Features
```
✓ View own balance
✓ View own history
✓ Earn points
✓ Redeem points
✗ View other users
✗ Admin functions
✗ Partner functions
```

## Permission Matrix

| Permission | Admin | Partner | User |
|-----------|-------|---------|------|
| View all users | ✓ | ✗ | ✗ |
| View own user | ✓ | ✓ | ✓ |
| View all transactions | ✓ | ✗ | ✗ |
| View own transactions | ✓ | ✓ | ✓ |
| Earn points (own user) | ✓ | ✓ | ✓ |
| Earn points (other user) | ✓ | ✓ * | ✗ |
| Redeem points | ✓ | ✓ | ✓ |
| Reset user | ✓ | ✗ | ✗ |
| Bulk actions | ✓ | ✗ | ✗ |
| System settings | ✓ | ✗ | ✗ |
| View admin panel | ✓ | ✗ | ✗ |

*Partner: Only for users in their brand

## Setting User Roles

### Add Admin User
```sql
-- After user signs up, get their user_id from auth.users
INSERT INTO airpoints_roles (user_id, role)
VALUES ('user-uuid-here', 'admin');
```

### Add Partner User
```sql
INSERT INTO airpoints_roles (user_id, role, partner_id)
VALUES ('user-uuid-here', 'partner', 'brand_name');
```

### Add Regular User
```sql
INSERT INTO airpoints_roles (user_id, role)
VALUES ('user-uuid-here', 'user');
```

### Update Existing Role
```sql
UPDATE airpoints_roles
SET role = 'admin'
WHERE user_id = 'user-uuid-here';
```

## Testing Each Role

### Test Admin
1. Create new account: `admin@example.com`
2. Set role to admin (see above)
3. Login and verify:
   - Dashboard tab appears
   - Admin Panel tab appears
   - Test Panel tab appears
   - Can see "Reset User" button
   - Can see "Bulk Action" button

### Test Partner
1. Create new account: `partner@example.com`
2. Set role to partner with brand (see above)
3. Login and verify:
   - Dashboard tab appears
   - Test Panel tab appears
   - Admin Panel tab NOT visible
   - Can only see own brand data

### Test User
1. Create new account: `user@example.com`
2. Set role to user (see above)
3. Login and verify:
   - Only Dashboard tab visible
   - Test Panel tab NOT visible
   - Admin Panel tab NOT visible
   - Can only see own balance and history

## Role-Based UI Components

### Dashboard Tabs
```tsx
<TabsList className="grid w-full grid-cols-2 mb-8 md:grid-cols-3">
  <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
  {isAdmin && <TabsTrigger value="admin">Admin Panel</TabsTrigger>}
  {(isAdmin || isPartner) && <TabsTrigger value="test">Test Panel</TabsTrigger>}
</TabsList>
```

### Conditional Components
```tsx
// Admin-only feature
{isAdmin && (
  <Card className="p-6">
    <AdminFunctions />
  </Card>
)}

// Partner or Admin feature
{(isAdmin || isPartner) && (
  <Card className="p-6">
    <PartnerFunctions />
  </Card>
)}
```

## Best Practices

### For Admins
- Only create admin accounts for trusted staff
- Use strong passwords
- Enable 2FA when available
- Review audit logs regularly
- Rotate admin credentials periodically

### For Partners
- Assign partners to specific brands via `partner_id`
- Verify partner identity before assigning role
- Monitor partner activity via logs
- Use separate accounts for each partner

### For Users
- Educate users about account security
- Encourage password managers
- Implement 2FA for high-value accounts
- Monitor suspicious activity

## FAQ

**Q: Can I change a user's role?**
A: Yes, use UPDATE on airpoints_roles table. Changes take effect on next login.

**Q: Can a user have multiple roles?**
A: No, only one role per user_id. Use partner_id for brand scoping.

**Q: What happens if a user has no role entry?**
A: They cannot access the dashboard (access denied).

**Q: Can partners see other partners' data?**
A: No, RLS policies enforce partner_id scoping.

**Q: How is access enforced?**
A: Via Supabase Row-Level Security (RLS) policies at database level - cannot be bypassed from frontend.

## Troubleshooting

**Issue**: User cannot login
- Solution: Verify email is verified in auth.users
- Check user_id exists in airpoints_roles

**Issue**: User sees "Access Denied"
- Solution: Verify user's role is set in airpoints_roles table
- Check role value is exactly 'admin', 'partner', or 'user'

**Issue**: Partner sees other partners' data
- Solution: Check RLS policy is correctly filtering by partner_id
- Verify partner_id is set in airpoints_roles

**Issue**: Admin cannot see all data
- Solution: Verify role is exactly 'admin' (case-sensitive)
- Check RLS policy includes admin bypass

---

For more details, see:
- RBAC_AUTH_IMPLEMENTATION_COMPLETE.md
- SECURITY.md
- Database schema documentation
