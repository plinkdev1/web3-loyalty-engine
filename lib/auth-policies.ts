import { UserRole, AuthType } from '@/context/auth-context'

export interface RoleAuthTypePolicy {
  role: UserRole
  allowedAuthTypes: AuthType[]
  requireAuthTypes?: AuthType[]
  description: string
}

export const AUTH_POLICIES: Record<UserRole, RoleAuthTypePolicy> = {
  admin: {
    role: 'admin',
    allowedAuthTypes: ['email'],
    requireAuthTypes: ['email'],
    description: 'Admins must use email authentication only for strongest security',
  },
  partner: {
    role: 'partner',
    allowedAuthTypes: ['email', 'wallet'],
    description: 'Partners can use email or wallet authentication',
  },
  user: {
    role: 'user',
    allowedAuthTypes: ['wallet', 'zklogin'],
    description: 'Users must use wallet or ZKLogin (no email authentication)',
  },
}

export const enforceAuthPolicy = (
  role: UserRole | null | undefined,
  authType: AuthType | null | undefined,
): {
  allowed: boolean
  reason?: string
} => {
  if (!role || !authType) {
    return { allowed: false, reason: 'No role or auth type provided' }
  }

  const policy = AUTH_POLICIES[role]
  if (!policy) {
    return { allowed: false, reason: `Unknown role: ${role}` }
  }

  if (!policy.allowedAuthTypes.includes(authType)) {
    return {
      allowed: false,
      reason: `${role} role cannot use ${authType} authentication. Allowed: ${policy.allowedAuthTypes.join(', ')}`,
    }
  }

  return { allowed: true }
}

export const canPerformAction = (
  role: UserRole | null | undefined,
  authType: AuthType | null | undefined,
  requiredRole: UserRole,
  requiredAuthTypes?: AuthType[],
): boolean => {
  if (!role || !authType) return false

  // Check role requirement
  if (requiredRole === 'admin' && role !== 'admin') return false
  if (requiredRole === 'partner' && role !== 'admin' && role !== 'partner') return false
  if (requiredRole === 'user' && !role) return false

  // Check auth type requirement if specified
  if (requiredAuthTypes && !requiredAuthTypes.includes(authType)) {
    return false
  }

  return true
}

export const getAuthTypeLabel = (authType: AuthType): string => {
  const labels: Record<AuthType, string> = {
    email: 'Email/Password',
    wallet: 'Sui Wallet',
    zklogin: 'ZK Login',
  }
  return labels[authType] || authType
}

export const getRoleLabel = (role: UserRole): string => {
  const labels: Record<UserRole, string> = {
    admin: 'Administrator',
    partner: 'Partner',
    user: 'User',
  }
  return labels[role] || role
}

export interface AuthContext {
  role: UserRole | null
  authType: AuthType | null
  email?: string
  walletAddress?: string
}

export const validateAuthContext = (context: AuthContext): {
  valid: boolean
  errors: string[]
} => {
  const errors: string[] = []

  if (!context.role) {
    errors.push('No role assigned')
  }

  if (!context.authType) {
    errors.push('No auth type')
  }

  if (context.authType && context.role) {
    const policy = AUTH_POLICIES[context.role]
    if (!policy.allowedAuthTypes.includes(context.authType)) {
      errors.push(
        `${context.role} cannot use ${context.authType} auth. Allowed: ${policy.allowedAuthTypes.join(', ')}`,
      )
    }
  }

  if (context.authType === 'email' && !context.email) {
    errors.push('Email auth type requires email address')
  }

  if ((context.authType === 'wallet' || context.authType === 'zklogin') && !context.walletAddress) {
    errors.push(`${context.authType} auth type requires wallet address`)
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}
