import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const limit = Math.min(parseInt(searchParams.get('limit') || '100'), 200)

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data: entries, error } = await supabase
      .from('leaderboard_entries')
      .select('id, user_id, rank, total_points, tier, earnings_this_month, days_streak, updated_at')
      .order('total_points', { ascending: false })
      .limit(limit)

    if (error) throw error

    // Enrich with display names from airpoints_balances (has wallet_address)
    const enriched = await Promise.all(
      (entries || []).map(async (entry, index) => {
        const { data: bal } = await supabase
          .from('airpoints_balances')
          .select('wallet_address, display_name')
          .eq('user_id', entry.user_id)
          .single()

        return {
          ...entry,
          rank: index + 1,
          display_name: bal?.display_name || bal?.wallet_address?.slice(0, 8) + '...' || `User ${index + 1}`,
        }
      })
    )

    return NextResponse.json({ entries: enriched })
  } catch (error) {
    console.error('[v0] Leaderboard error:', error)
    return NextResponse.json({ error: 'Failed to fetch leaderboard' }, { status: 500 })
  }
}
