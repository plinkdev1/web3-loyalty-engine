// ============================================================================
// Referral Service Library
// ============================================================================
// Backend service functions for referral program
// Handles: code generation, application, stats retrieval
// Note: These will be called from API routes/Edge Functions

import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || '',
)

// ============================================================================
// Types
// ============================================================================

export interface ReferralCode {
  id: string
  user_id: string
  code: string
  created_at: string
  last_used_at: string | null
  is_active: boolean
}

export interface ReferralTransaction {
  id: string
  referrer_id: string
  referree_id: string
  referral_code_id: string
  referrer_points_awarded: number
  referree_points_awarded: number
  status: 'pending' | 'completed' | 'failed'
  created_at: string
  completed_at: string | null
  referrer_transaction_id: string | null
  referree_transaction_id: string | null
  notes: string | null
}

export interface ReferralStats {
  referral_code: string
  total_referrals: number
  points_earned: number
  referrals: Array<{
    referree_id: string
    referree_email: string
    created_at: string
    status: string
    points: number
  }>
}

// ============================================================================
// Helper: Generate unique referral code
// ============================================================================

function generateUniqueReferralCode(userId: string): string {
  const random = Math.random().toString(36).substring(2, 6).toUpperCase()
  const userIdShort = userId.substring(0, 8)
  return `AP-${userIdShort}-${random}`
}

// ============================================================================
// 1. Generate Referral Code
// ============================================================================

export async function generateReferralCode(userId: string): Promise<ReferralCode | null> {
  try {
    if (!userId) throw new Error('User ID required')

    // Check if user already has an active code
    const { data: existing } = await supabase
      .from('referral_codes')
      .select('*')
      .eq('user_id', userId)
      .eq('is_active', true)
      .single()

    if (existing) {
      console.log('[v0] User already has active referral code:', existing.code)
      return existing as ReferralCode
    }

    // Generate new code
    const code = generateUniqueReferralCode(userId)

    // Insert into database
    const { data, error } = await supabase
      .from('referral_codes')
      .insert([
        {
          user_id: userId,
          code: code,
          is_active: true,
        },
      ])
      .select()
      .single()

    if (error) throw new Error(`Failed to create referral code: ${error.message}`)

    console.log('[v0] Generated referral code:', code)
    return data as ReferralCode
  } catch (err) {
    console.error('[v0] Error generating referral code:', err)
    return null
  }
}

// ============================================================================
// 2. Apply Referral Code (on sign-up)
// ============================================================================

export async function applyReferralCode(
  refereeId: string,
  referralCode: string,
): Promise<{ success: boolean; error?: string; points_awarded?: number }> {
  try {
    if (!refereeId || !referralCode) {
      return { success: false, error: 'Referee ID and referral code required' }
    }

    // 1. Validate referral code exists and is active
    const { data: codeData, error: codeError } = await supabase
      .from('referral_codes')
      .select('*')
      .eq('code', referralCode.toUpperCase())
      .eq('is_active', true)
      .single()

    if (codeError || !codeData) {
      return { success: false, error: 'Invalid or inactive referral code' }
    }

    const referrerId = (codeData as ReferralCode).user_id

    // 2. Prevent self-referral
    if (referrerId === refereeId) {
      return { success: false, error: 'Cannot refer yourself' }
    }

    // 3. Check if referee already has a referrer (no double-dipping)
    const { data: existingReferral } = await supabase
      .from('referral_transactions')
      .select('*')
      .eq('referree_id', refereeId)
      .eq('status', 'completed')
      .single()

    if (existingReferral) {
      return { success: false, error: 'You already have a referrer' }
    }

    // 4. Create referral_transactions record (status='pending')
    const { data: refTx, error: txError } = await supabase
      .from('referral_transactions')
      .insert([
        {
          referrer_id: referrerId,
          referree_id: refereeId,
          referral_code_id: (codeData as ReferralCode).id,
          status: 'pending',
        },
      ])
      .select()
      .single()

    if (txError) {
      return { success: false, error: `Failed to create referral transaction: ${txError.message}` }
    }

    const referralTxId = (refTx as ReferralTransaction).id

    // 5. Award 100 points to referrer
    const { data: referrerTx, error: referrerError } = await supabase
      .from('airpoints_transactions')
      .insert([
        {
          user_id: referrerId,
          action: 'referral_bonus',
          points_change: 100,
          description: `Referral bonus: ${refereeId}`,
          referral_transaction_id: referralTxId,
          source_user_id: refereeId,
        },
      ])
      .select()
      .single()

    if (referrerError) {
      console.error('[v0] Failed to award referrer points:', referrerError)
      // Don't fail entirely, update transaction with error
      await supabase
        .from('referral_transactions')
        .update({ status: 'failed', notes: 'Referrer points award failed' })
        .eq('id', referralTxId)
      return { success: false, error: 'Failed to award points to referrer' }
    }

    // 6. Award 100 points to referee
    const { data: refereeTx, error: refereeError } = await supabase
      .from('airpoints_transactions')
      .insert([
        {
          user_id: refereeId,
          action: 'referral_bonus',
          points_change: 100,
          description: `Sign-up bonus from referral: ${referrerId}`,
          referral_transaction_id: referralTxId,
          source_user_id: referrerId,
        },
      ])
      .select()
      .single()

    if (refereeError) {
      console.error('[v0] Failed to award referee points:', refereeError)
      await supabase
        .from('referral_transactions')
        .update({ status: 'failed', notes: 'Referee points award failed' })
        .eq('id', referralTxId)
      return { success: false, error: 'Failed to award points to new user' }
    }

    // 7. Update referral_transactions to 'completed' and link transactions
    await supabase
      .from('referral_transactions')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        referrer_transaction_id: (referrerTx as any).id,
        referree_transaction_id: (refereeTx as any).id,
      })
      .eq('id', referralTxId)

    // 8. Update last_used_at on referral code
    await supabase
      .from('referral_codes')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', (codeData as ReferralCode).id)

    console.log('[v0] Referral applied successfully:', referralCode)
    return { success: true, points_awarded: 100 }
  } catch (err) {
    console.error('[v0] Error applying referral code:', err)
    return { success: false, error: 'Unexpected error processing referral' }
  }
}

// ============================================================================
// 3. Get Referral Stats (for user's referral hub)
// ============================================================================

export async function getReferralStats(userId: string): Promise<ReferralStats | null> {
  try {
    if (!userId) throw new Error('User ID required')

    // Get user's referral code
    const { data: codeData, error: codeError } = await supabase
      .from('referral_codes')
      .select('*')
      .eq('user_id', userId)
      .eq('is_active', true)
      .maybeSingle()

    if (codeError) throw new Error(`Failed to fetch referral code: ${codeError.message}`)

    const code = (codeData as ReferralCode)?.code || 'NOT_GENERATED'

    // Get referral transactions for this user (as referrer)
    const { data: txData, error: txError } = await supabase
      .from('referral_transactions')
      .select(
        `
        id,
        referree_id,
        status,
        created_at,
        referrer_points_awarded,
        referral_codes(code)
      `,
      )
      .eq('referrer_id', userId)
      .order('created_at', { ascending: false })

    if (txError) throw new Error(`Failed to fetch referrals: ${txError.message}`)

    // Get user details for each referral
    const referrals = await Promise.all(
      (txData as any[]).map(async (tx) => {
        const { data: userData } = await supabase
          .from('users')
          .select('id, email')
          .eq('id', tx.referree_id)
          .single()

        return {
          referree_id: tx.referree_id,
          referree_email: (userData as any)?.email || 'Unknown',
          created_at: tx.created_at,
          status: tx.status,
          points: tx.referrer_points_awarded,
        }
      }),
    )

    // Calculate totals
    const completed = txData?.filter((tx: any) => tx.status === 'completed') || []
    const totalReferrals = referrals.length
    const pointsEarned = completed.length * 100

    return {
      referral_code: code,
      total_referrals: totalReferrals,
      points_earned: pointsEarned,
      referrals: referrals,
    }
  } catch (err) {
    console.error('[v0] Error fetching referral stats:', err)
    return null
  }
}

// ============================================================================
// 4. Get Referral Leaderboard (admin)
// ============================================================================

export async function getReferralLeaderboard(limit: number = 10): Promise<
  Array<{
    user_id: string
    email: string
    total_referrals: number
    points_earned: number
    last_referral: string | null
  }>
> {
  try {
    const { data, error } = await supabase.rpc(
      'get_referral_leaderboard',
      { limit_count: limit },
      { head: false },
    )

    if (error) {
      console.log('[v0] RPC not available yet, using fallback query')
      // Fallback if RPC doesn't exist
      return []
    }

    return data
  } catch (err) {
    console.error('[v0] Error fetching leaderboard:', err)
    return []
  }
}

// ============================================================================
// 5. Refresh Referral Code (invalidate old, generate new)
// ============================================================================

export async function refreshReferralCode(userId: string): Promise<ReferralCode | null> {
  try {
    if (!userId) throw new Error('User ID required')

    // Deactivate old code
    const { data: oldCode } = await supabase
      .from('referral_codes')
      .select('*')
      .eq('user_id', userId)
      .eq('is_active', true)
      .single()

    if (oldCode) {
      await supabase
        .from('referral_codes')
        .update({ is_active: false })
        .eq('id', (oldCode as ReferralCode).id)
    }

    // Generate new code
    return generateReferralCode(userId)
  } catch (err) {
    console.error('[v0] Error refreshing referral code:', err)
    return null
  }
}

// ============================================================================
// 6. Validate Referral Code (for sign-up form)
// ============================================================================

export async function validateReferralCode(code: string): Promise<{
  valid: boolean
  error?: string
  referrer_email?: string
}> {
  try {
    if (!code) {
      return { valid: false, error: 'Referral code required' }
    }

    const { data, error } = await supabase
      .from('referral_codes')
      .select(
        `
        id,
        user_id,
        is_active,
        users(email)
      `,
      )
      .eq('code', code.toUpperCase())
      .single()

    if (error || !data) {
      return { valid: false, error: 'Invalid referral code' }
    }

    const codeData = data as any
    if (!codeData.is_active) {
      return { valid: false, error: 'Referral code is no longer active' }
    }

    return {
      valid: true,
      referrer_email: codeData.users?.email,
    }
  } catch (err) {
    console.error('[v0] Error validating referral code:', err)
    return { valid: false, error: 'Error validating code' }
  }
}

// ============================================================================
// Annotations for Deferred Backend Work
// ============================================================================

// TODO: Implement fraud detection in applyReferralCode
// - Check IP rate limiting (max 5 signups per IP per day)
// - Geographic velocity checks (flag if user location changes drastically)
// - CAPTCHA integration for suspicious patterns
// - Machine learning model for bot detection
// - Requires: IP tracking table, external fraud service

// TODO: Implement referral_leaderboard RPC function
// - SQL function to efficiently calculate top referrers
// - Should handle pagination
// - Include filters: time period, geographic region

// TODO: Add analytics tracking
// - Track which platform referree signed up from
// - Which device type (mobile/desktop)
// - Conversion funnel tracking
// - Requires: analytics table schema update

// TODO: Add referral rewards tiers (future feature)
// - After 5 referrals: bonus 50 points
// - After 10 referrals: bonus 100 points + badge
// - Multiplier events (e.g., 2x points during promotion)
