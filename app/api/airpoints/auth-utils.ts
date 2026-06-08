/**
 * Airpoints Master API - Authorization Utilities
 * Handles wallet_address parameter authorization for dual-auth flows
 */

import { createClient } from '@supabase/supabase-js'

interface AuthContext {
  userId: string
  email: string
  isAdmin: boolean
}

/**
 * Verify authorization for wallet access
 * Implements the authorization logic for optional wallet_address parameter
 */
export async function authorizeWalletAccess(
  supabaseAdmin: any,
  callerContext: AuthContext,
  targetWallet?: string
): Promise<{ authorized: boolean; error?: string }> {
  // Case 1: Caller is admin - allow full access
  if (callerContext.isAdmin) {
    return { authorized: true }
  }

  // Case 2: No target wallet specified - caller operates on their own wallet
  if (!targetWallet) {
    return { authorized: true }
  }

  // Case 3: Target wallet specified - verify ownership
  try {
    const { data: walletMapping } = await supabaseAdmin
      .from('user_wallet_mappings')
      .select('user_id')
      .eq('wallet_address', targetWallet)
      .eq('user_id', callerContext.userId)
      .single()

    if (walletMapping) {
      return { authorized: true }
    }

    // Caller doesn't own this wallet
    return {
      authorized: false,
      error: `Unauthorized: You do not have permission to access wallet ${targetWallet}`,
    }
  } catch (err) {
    return {
      authorized: false,
      error: 'Failed to verify wallet ownership',
    }
  }
}

/**
 * Get wallet address for authenticated user
 * Returns user's primary wallet or throws error
 */
export async function getWalletForUser(supabaseAdmin: any, userId: string): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from('user_wallet_mappings')
    .select('wallet_address')
    .eq('user_id', userId)
    .eq('is_primary', true)
    .single()

  if (error || !data) {
    throw new Error(`User ${userId} has no primary wallet configured`)
  }

  return data.wallet_address
}

/**
 * Extract auth context from bearer token
 */
export async function extractAuthContext(
  supabaseAdmin: any,
  supabaseAnon: any,
  token: string
): Promise<AuthContext> {
  // Verify token and get user
  const { data: { user }, error: authError } = await supabaseAnon.auth.getUser(token)

  if (authError || !user) {
    throw new Error('Invalid authentication token')
  }

  // Check if user is admin
  const { data: roleData } = await supabaseAdmin
    .from('airpoints_roles')
    .select('role')
    .eq('user_id', user.id)
    .single()

  return {
    userId: user.id,
    email: user.email || '',
    isAdmin: roleData?.role === 'admin',
  }
}
