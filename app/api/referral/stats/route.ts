// ============================================================================
// API Route: GET /api/referral/stats
// ============================================================================
// Retrieves referral statistics for the authenticated user
// Returns: { totalReferrals, earnedPoints, pendingRewards, activeReferrals }

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const supabase = createClient(supabaseUrl, supabaseAnonKey)

    // Get authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token)

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get referral stats from referral_transactions table
    const { data: transactions, error: txError } = await supabase
      .from('referral_transactions')
      .select('*')
      .eq('referrer_id', user.id)

    if (txError) {
      console.error('[v0] Error querying referral transactions:', txError)
      // Return default stats if query fails
      return NextResponse.json({
        totalReferrals: 0,
        earnedPoints: 0,
        pendingRewards: 0,
        activeReferrals: 0,
      }, { status: 200 })
    }

    // Calculate stats from actual data
    const completedTxs = (transactions || []).filter(tx => tx.status === 'completed')
    const pendingTxs = (transactions || []).filter(tx => tx.status === 'pending')
    
    const totalReferrals = transactions?.length || 0
    const earnedPoints = completedTxs.reduce((sum, tx) => sum + (tx.referrer_points_awarded || 100), 0)
    const pendingRewards = pendingTxs.reduce((sum, tx) => sum + (tx.referrer_points_awarded || 100), 0)
    const activeReferrals = completedTxs.length

    return NextResponse.json({
      totalReferrals,
      earnedPoints,
      pendingRewards,
      activeReferrals,
    }, { status: 200 })
  } catch (err) {
    console.error('[v0] Error fetching referral stats:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    )
  }
}
