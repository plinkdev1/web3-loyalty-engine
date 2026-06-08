import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '')
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get user's current balance and tier
    const { data: balanceData, error: balanceError } = await supabase
      .from('airpoints_balances')
      .select('balance, user_id')
      .eq('user_id', user.id)
      .single()

    if (balanceError) {
      return NextResponse.json({ error: 'Balance not found' }, { status: 404 })
    }

    // Get user's subscription tier
    const { data: tierData, error: tierError } = await supabase
      .from('user_subscriptions')
      .select('tier')
      .eq('user_id', user.id)
      .single()

    if (tierError) {
      return NextResponse.json({ error: 'Tier data not found' }, { status: 404 })
    }

    // Get tier thresholds
    const { data: thresholds, error: thresholdsError } = await supabase
      .from('tier_thresholds')
      .select('*')
      .order('min_points', { ascending: true })

    if (thresholdsError) {
      return NextResponse.json({ error: 'Tier thresholds not found' }, { status: 404 })
    }

    // Calculate progress to next tier
    const currentTierIndex = thresholds.findIndex(t => t.tier === tierData.tier)
    const nextTierIndex = currentTierIndex + 1
    const nextTier = nextTierIndex < thresholds.length ? thresholds[nextTierIndex] : null

    let progressPercentage = 100
    let pointsToNextTier = 0
    let nextTierName = null

    if (nextTier) {
      const currentTierMinPoints = thresholds[currentTierIndex].min_points
      const nextTierMinPoints = nextTier.min_points
      const rangeSize = nextTierMinPoints - currentTierMinPoints
      const currentProgress = balanceData.balance - currentTierMinPoints
      
      progressPercentage = Math.min(100, (currentProgress / rangeSize) * 100)
      pointsToNextTier = Math.max(0, nextTierMinPoints - balanceData.balance)
      nextTierName = nextTier.tier
    }

    // Get user's unlocked perks
    const { data: unlockedPerks, error: perksError } = await supabase
      .from('user_tier_unlocks')
      .select(`
        id,
        perk_id,
        tier_level,
        unlocked_at,
        tier_perks(name, description, feature_flag, perk_value, icon_url)
      `)
      .eq('user_id', user.id)
      .order('unlocked_at', { ascending: false })

    if (perksError) {
      console.error('[v0] Error fetching perks:', perksError)
    }

    return NextResponse.json({
      success: true,
      tier: {
        current: tierData.tier,
        next: nextTierName,
        balance: balanceData.balance,
        progressPercentage,
        pointsToNextTier,
      },
      perks: unlockedPerks || [],
    })
  } catch (error) {
    console.error('[v0] Tier progress error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
