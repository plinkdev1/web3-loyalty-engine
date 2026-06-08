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

    // Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check admin role
    const { data: adminRole, error: roleError } = await supabase
      .from('airpoints_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .single()

    if (!adminRole || roleError?.code === 'PGRST116') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // Get all conversions (admin view)
    const { data: conversions, error: convError } = await supabase
      .from('token_conversions')
      .select(`
        id,
        user_id,
        token_id,
        airpoints_amount,
        token_amount,
        conversion_fee,
        user_tier,
        status,
        created_at,
        completed_at,
        tokens_config:token_id (
          token_name,
          symbol
        )
      `)
      .eq('status', 'completed')

    if (convError) {
      console.error('[v0] Conversions fetch error:', convError)
      return NextResponse.json(
        { error: 'Failed to fetch conversion stats' },
        { status: 500 }
      )
    }

    // Calculate stats
    const totalConversions = conversions?.length || 0
    const totalAirpointsConverted = conversions?.reduce((sum, c) => sum + (c.airpoints_amount || 0), 0) || 0
    const totalFeesCollected = conversions?.reduce((sum, c) => sum + (c.conversion_fee || 0), 0) || 0
    const totalTokensMinted = conversions?.reduce((sum, c) => sum + (c.token_amount || 0), 0) || 0

    // Stats by tier
    const statsByTier = {
      bronze: conversions?.filter(c => c.user_tier === 'Bronze') || [],
      silver: conversions?.filter(c => c.user_tier === 'Silver') || [],
      gold: conversions?.filter(c => c.user_tier === 'Gold') || [],
      platinum: conversions?.filter(c => c.user_tier === 'Platinum') || [],
    }

    const tierStats = Object.entries(statsByTier).reduce((acc, [tier, items]) => ({
      ...acc,
      [tier]: {
        conversions: items.length,
        airpoints: items.reduce((sum, c) => sum + (c.airpoints_amount || 0), 0),
        fees: items.reduce((sum, c) => sum + (c.conversion_fee || 0), 0),
        tokens: items.reduce((sum, c) => sum + (c.token_amount || 0), 0),
      },
    }), {})

    // Stats by token
    const tokenStats: Record<string, any> = {}
    conversions?.forEach(c => {
      if (!tokenStats[c.tokens_config?.token_name]) {
        tokenStats[c.tokens_config?.token_name || 'unknown'] = {
          conversions: 0,
          airpoints: 0,
          fees: 0,
          tokens: 0,
        }
      }
      tokenStats[c.tokens_config?.token_name || 'unknown'].conversions += 1
      tokenStats[c.tokens_config?.token_name || 'unknown'].airpoints += c.airpoints_amount || 0
      tokenStats[c.tokens_config?.token_name || 'unknown'].fees += c.conversion_fee || 0
      tokenStats[c.tokens_config?.token_name || 'unknown'].tokens += c.token_amount || 0
    })

    // Daily stats (last 30 days)
    const dailyStats: Record<string, any> = {}
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    conversions?.forEach(c => {
      const date = new Date(c.created_at).toISOString().split('T')[0]
      if (!dailyStats[date]) {
        dailyStats[date] = {
          conversions: 0,
          airpoints: 0,
          fees: 0,
          tokens: 0,
        }
      }
      dailyStats[date].conversions += 1
      dailyStats[date].airpoints += c.airpoints_amount || 0
      dailyStats[date].fees += c.conversion_fee || 0
      dailyStats[date].tokens += c.token_amount || 0
    })

    return NextResponse.json({
      overall: {
        total_conversions: totalConversions,
        total_airpoints_converted: totalAirpointsConverted,
        total_fees_collected: totalFeesCollected,
        total_tokens_minted: parseFloat(totalTokensMinted.toFixed(8)),
        average_fee_per_conversion: totalConversions > 0 
          ? Math.round(totalFeesCollected / totalConversions) 
          : 0,
      },
      by_tier: tierStats,
      by_token: tokenStats,
      daily_trends: Object.entries(dailyStats)
        .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
        .map(([date, stats]) => ({ date, ...stats })),
      last_updated: new Date().toISOString(),
    })
  } catch (error) {
    console.error('[v0] Conversion stats error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch conversion stats' },
      { status: 500 }
    )
  }
}
