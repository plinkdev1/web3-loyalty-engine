import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
)

async function isAdmin(userId: string) {
  const { data } = await supabase
    .from('airpoints_roles')
    .select('role')
    .eq('user_id', userId)
    .single()
  return data?.role === 'admin'
}

export async function GET(request: NextRequest) {
  try {
    const user = await supabase.auth.getUser()
    if (!user.data.user || !(await isAdmin(user.data.user.id))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { data: stats, error } = await supabase
      .from('marketplace_stats')
      .select('*, marketplace_items(name, category)')
      .order('total_points_spent', { ascending: false })

    if (error) throw error

    const totalRedeemed = stats?.reduce((sum, s) => sum + (s.total_redeemed || 0), 0) || 0
    const totalPointsSpent = stats?.reduce((sum, s) => sum + (s.total_points_spent || 0), 0) || 0

    // Get monthly trends
    const { data: monthlyData } = await supabase
      .from('marketplace_redemptions')
      .select('created_at', { count: 'exact' })
      .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())

    return NextResponse.json({
      stats: stats || [],
      totals: {
        totalRedeemed,
        totalPointsSpent,
        monthlyRedemptions: monthlyData?.[0] || 0,
      },
    })
  } catch (error) {
    console.error('Marketplace stats error:', error)
    return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 })
  }
}
