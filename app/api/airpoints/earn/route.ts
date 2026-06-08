import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { authorizeWalletAccess, extractAuthContext, getWalletForUser } from '../auth-utils'

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const body = await request.json()
    const { amount, type, description, source_app, wallet_address } = body

    // Validate input
    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 })
    }
    if (!type || !description || !source_app) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

    const supabaseAnon = createClient(supabaseUrl, supabaseAnonKey)
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

    // Extract auth context and verify authorization
    const authContext = await extractAuthContext(supabaseAdmin, supabaseAnon, token)
    const authCheck = await authorizeWalletAccess(supabaseAdmin, authContext, wallet_address)

    if (!authCheck.authorized) {
      return NextResponse.json({ error: authCheck.error || 'Unauthorized' }, { status: 403 })
    }

    // Determine which wallet to earn to
    const targetWallet = wallet_address || (await getWalletForUser(supabaseAdmin, authContext.userId))

    // Get current balance, tier, and multiplier
    const { data: balanceData } = await supabaseAdmin
      .from('airpoints_balances')
      .select('balance, tier, tier_multiplier')
      .eq('wallet_address', targetWallet)
      .single()

    if (!balanceData) {
      return NextResponse.json({ error: 'Wallet not found' }, { status: 404 })
    }

    // Get active staking multiplier if any stakes exist
    const { data: stakes } = await supabaseAdmin
      .from('airpoints_stakes')
      .select('multiplier, unlock_date, status')
      .eq('user_id', authContext.userId)
      .eq('status', 'active')
      .gte('unlock_date', new Date().toISOString())
      .order('multiplier', { ascending: false })
      .limit(1)

    // Calculate combined multiplier: tier * staking
    const tierMultiplier = Number(balanceData.tier_multiplier) || 1.0
    const stakingMultiplier = (stakes && stakes.length > 0) ? Number(stakes[0].multiplier) : 1.0
    const totalMultiplier = tierMultiplier * stakingMultiplier
    const earnedAmount = Math.round(amount * totalMultiplier)

    // Create transaction record with multiplier tracking
    const now = new Date().toISOString()
    const { data: transaction, error: txError } = await supabaseAdmin
      .from('airpoints_transactions')
      .insert({
        wallet_address: targetWallet,
        action_type: 'earn',
        amount: earnedAmount,
        base_points: amount,
        multiplier_applied: totalMultiplier,
        reason: description,
        source_app,
        balance_before: balanceData.balance,
        balance_after: balanceData.balance + earnedAmount,
        created_at: now,
        metadata: {
          tier_multiplier: tierMultiplier,
          staking_multiplier: stakingMultiplier,
          combined_multiplier: totalMultiplier,
        },
      })
      .select()
      .single()

    if (txError) {
      throw txError
    }

    // Update balance
    const newBalance = balanceData.balance + earnedAmount
    const { error: updateError } = await supabaseAdmin
      .from('airpoints_balances')
      .update({
        balance: newBalance,
        last_earned: now,
        last_updated: now,
      })
      .eq('wallet_address', targetWallet)

    if (updateError) {
      throw updateError
    }

    return NextResponse.json({
      success: true,
      message: `Earned ${earnedAmount} points (${amount} base × ${tierMultiplier} tier × ${stakingMultiplier} staking = ${totalMultiplier}x)`,
      newBalance,
      multipliers: {
        tier: tierMultiplier,
        staking: stakingMultiplier,
        combined: totalMultiplier,
      },
      transaction,
    })
  } catch (err) {
    console.error('[v0] Error earning points:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
