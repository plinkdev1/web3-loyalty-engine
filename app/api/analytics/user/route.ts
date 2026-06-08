import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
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

    // Get all analytics events for this user
    const { data: events, error: eventsError } = await supabase
      .from('user_analytics_events')
      .select('event_type, points_amount, created_at, metadata')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(500)

    if (eventsError) throw eventsError

    // Get monthly stats
    const { data: monthlyStats } = await supabase
      .from('user_monthly_stats')
      .select('*')
      .eq('user_id', user.id)
      .order('month', { ascending: false })
      .limit(12)

    // Calculate earning breakdown by source
    const breakdown: Record<string, number> = {
      daily: 0,
      quest: 0,
      referral: 0,
      partner: 0,
    }

    let totalEarned = 0
    let totalSpent = 0

    ;(events || []).forEach(e => {
      const amt = e.points_amount || 0
      if (e.event_type.startsWith('earn_')) {
        totalEarned += amt
        const source = e.event_type.replace('earn_', '')
        if (source in breakdown) breakdown[source] += amt
      } else if (e.event_type.startsWith('spend_') || e.event_type === 'burn') {
        totalSpent += amt
      }
    })

    // Last 30 days daily breakdown
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    const last30 = (events || []).filter(e =>
      new Date(e.created_at) >= thirtyDaysAgo && e.event_type.startsWith('earn_')
    )

    const dailyMap: Record<string, number> = {}
    last30.forEach(e => {
      const day = e.created_at.slice(0, 10)
      dailyMap[day] = (dailyMap[day] || 0) + (e.points_amount || 0)
    })

    const last_30_days = Object.entries(dailyMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, points_earned]) => ({ date, points_earned }))

    const avgMultiplier = monthlyStats?.length
      ? (monthlyStats[0]?.earn_breakdown as any)?.avg_multiplier || 1.0
      : 1.0

    return NextResponse.json({
      total_earned: totalEarned,
      total_spent: totalSpent,
      earning_breakdown: breakdown,
      monthly_stats: monthlyStats || [],
      last_30_days,
      average_multiplier: avgMultiplier,
    })
  } catch (error) {
    console.error('[v0] Analytics error:', error)
    return NextResponse.json({ error: 'Failed to fetch analytics' }, { status: 500 })
  }
}
