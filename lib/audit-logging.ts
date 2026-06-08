import { createClient } from '@supabase/supabase-js'

// Create Supabase admin client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export type AuditAction =
  | 'LOGIN_EMAIL'
  | 'LOGIN_WALLET'
  | 'LOGIN_ZKLOGIN'
  | 'LOGOUT'
  | 'SIGNUP_EMAIL'
  | 'SIGNUP_WALLET'
  | 'ROLE_CHANGE'
  | 'WALLET_LINK'
  | 'ADMIN_ACTION'
  | 'RESET_USER'
  | 'BULK_ACTION'
  | '2FA_ENABLE'
  | '2FA_DISABLE'

export interface AuditLog {
  user_id?: string
  wallet_address?: string
  action: AuditAction
  resource_type?: string
  resource_id?: string
  status: 'success' | 'failure'
  details?: Record<string, unknown>
  ip_address?: string
  user_agent?: string
}

/**
 * Log audit event (backend only)
 */
export async function logAudit(log: AuditLog) {
  try {
    const { error } = await supabase.from('audit_logs').insert({
      user_id: log.user_id || null,
      wallet_address: log.wallet_address || null,
      action: log.action,
      resource_type: log.resource_type || null,
      resource_id: log.resource_id || null,
      status: log.status,
      details: log.details || null,
      ip_address: log.ip_address || null,
      user_agent: log.user_agent || null,
      created_at: new Date().toISOString(),
    })

    if (error) {
      console.warn('Audit logging failed:', error.message)
      // Don't throw - audit logging should not break the app
    }
  } catch (err) {
    console.warn('Audit logging error:', err)
  }
}

/**
 * Get audit logs for a user (admin only)
 */
export async function getUserAuditLogs(userId: string) {
  try {
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) {
      throw error
    }

    return data
  } catch (err) {
    console.error('Failed to fetch audit logs:', err)
    return []
  }
}

/**
 * Get audit logs for a wallet (admin only)
 */
export async function getWalletAuditLogs(walletAddress: string) {
  try {
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .eq('wallet_address', walletAddress)
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) {
      throw error
    }

    return data
  } catch (err) {
    console.error('Failed to fetch audit logs:', err)
    return []
  }
}

/**
 * Get all audit logs (admin only)
 */
export async function getAllAuditLogs(limit = 500) {
  try {
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error) {
      throw error
    }

    return data
  } catch (err) {
    console.error('Failed to fetch audit logs:', err)
    return []
  }
}

/**
 * Extract IP address from request (helper for API routes)
 */
export function getIpAddress(headers: Headers): string | undefined {
  return (
    headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    headers.get('x-real-ip') ||
    headers.get('cf-connecting-ip') ||
    undefined
  )
}

/**
 * Extract user agent from request (helper for API routes)
 */
export function getUserAgent(headers: Headers): string | undefined {
  return headers.get('user-agent') || undefined
}
