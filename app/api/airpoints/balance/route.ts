import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { authorizeWalletAccess, extractAuthContext, getWalletForUser } from '../auth-utils'

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const targetWallet = request.nextUrl.searchParams.get('wallet_address') || undefined

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

    const supabaseAnon = createClient(supabaseUrl, supabaseAnonKey)
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

    // Extract auth context and verify authorization
    const authContext = await extractAuthContext(supabaseAdmin, supabaseAnon, token)
    const authCheck = await authorizeWalletAccess(supabaseAdmin, authContext, targetWallet)

    if (!authCheck.authorized) {
      return NextResponse.json({ error: authCheck.error || 'Unauthorized' }, { status: 403 })
    }

    // Determine which wallet to query
    const walletToQuery = targetWallet || (await getWalletForUser(supabaseAdmin, authContext.userId))

    // Get balance from airpoints_balances
    const { data: balanceData, error: balanceError } = await supabaseAdmin
      .from('airpoints_balances')
      .select('balance, tier, tier_multiplier, lifetime_earned, created_at, updated_at')
      .eq('wallet_address', walletToQuery)
      .single()

    if (balanceError && balanceError.code !== 'PGRST116') {
      throw balanceError
    }

    if (!balanceData) {
      return NextResponse.json({
        balance: 0,
        tier: 'free',
        multiplier: 1.0,
        lifetimeEarned: 0,
        updatedAt: new Date().toISOString(),
      })
    }

    // Use tier_multiplier from database (actual subscription multiplier)
    const multiplier = Number(balanceData.tier_multiplier) || 1.0
    const lifetimeEarned = balanceData.lifetime_earned || 0

    return NextResponse.json({
      balance: balanceData.balance,
      tier: balanceData.tier,
      multiplier,
      lifetimeEarned,
      updatedAt: balanceData.updated_at,
    })
  } catch (err) {
    console.error('[v0] Error fetching balance:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
