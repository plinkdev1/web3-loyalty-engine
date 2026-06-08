import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization')
    const token = authHeader?.replace('Bearer ', '')

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    // Get user's tier to check eligibility
    const { data: subscription } = await supabase
      .from('user_subscriptions')
      .select('tier')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .single()

    const userTier = subscription?.tier || 'free'

    // Get available offerings
    const { data: offerings, error: offeringsError } = await supabase
      .from('redemption_offerings')
      .select('*')
      .eq('is_active', true)
      .order('points_cost', { ascending: true })

    if (offeringsError) throw offeringsError

    // Filter by tier eligibility
    const eligibleOfferings = offerings?.filter(offering => {
      if (!offering.tier_required) return true
      const tierOrder = { free: 0, pro: 1, pro_plus: 2 }
      return tierOrder[userTier] >= tierOrder[offering.tier_required]
    })

    return NextResponse.json({
      offerings: eligibleOfferings,
      user_tier: userTier
    })

  } catch (error) {
    console.error('[v0] Error fetching redemption offerings:', error)
    return NextResponse.json(
      { error: 'Failed to fetch offerings' },
      { status: 500 }
    )
  }
}
