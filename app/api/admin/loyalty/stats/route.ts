import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    // 1. Verify admin
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Missing authorization' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    const { data: { user } } = await supabase.auth.getUser(token)
    
    if (!user) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    const { data: role } = await supabase
      .from('airpoints_roles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (!role || role.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // 2. Parse query params
    const { searchParams } = new URL(request.url)
    const partnerId = searchParams.get('partner_id')
    const startDate = searchParams.get('start_date')
    const endDate = searchParams.get('end_date')

    // 3. Build query
    let query = supabase
      .from('loyalty_transactions')
      .select('*')
      .eq('status', 'completed')

    if (partnerId) query = query.eq('partner_id', partnerId)
    if (startDate) query = query.gte('created_at', startDate)
    if (endDate) query = query.lte('created_at', endDate)

    const { data: transactions, error: txError } = await query

    if (txError) {
      return NextResponse.json({ error: 'Failed to fetch transactions' }, { status: 500 })
    }

    // 4. Calculate stats
    const totalTransactions = transactions?.length || 0
    const earnTransactions = transactions?.filter(t => t.transaction_type === 'earn') || []
    const spendTransactions = transactions?.filter(t => t.transaction_type === 'spend') || []
    
    const totalPointsAwarded = earnTransactions.reduce((sum, t) => sum + t.points_amount, 0)
    const totalPointsSpent = spendTransactions.reduce((sum, t) => sum + t.points_amount, 0)
    
    const uniqueUsers = new Set(transactions?.map(t => t.user_id)).size

    // 5. Top partners
    const partnerStats = new Map()
    earnTransactions.forEach(t => {
      const current = partnerStats.get(t.partner_id) || 0
      partnerStats.set(t.partner_id, current + t.points_amount)
    })

    const { data: partners } = await supabase
      .from('loyalty_partners')
      .select('id, partner_name')
      .in('id', Array.from(partnerStats.keys()))

    const topPartners = Array.from(partnerStats.entries())
      .map(([partnerId, points]) => ({
        partner_name: partners?.find(p => p.id === partnerId)?.partner_name || 'Unknown',
        points_awarded: points
      }))
      .sort((a, b) => b.points_awarded - a.points_awarded)
      .slice(0, 5)

    // 6. Top actions
    const actionStats = new Map()
    earnTransactions.forEach(t => {
      const current = actionStats.get(t.action_type) || 0
      actionStats.set(t.action_type, current + 1)
    })

    const topActions = Array.from(actionStats.entries())
      .map(([action, count]) => ({ action_type: action, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)

    // 7. Daily volume (last 30 days)
    const dailyVolume = new Map()
    transactions?.forEach(t => {
      const date = t.created_at.split('T')[0]
      const current = dailyVolume.get(date) || { earn: 0, spend: 0 }
      if (t.transaction_type === 'earn') {
        current.earn += t.points_amount
      } else {
        current.spend += t.points_amount
      }
      dailyVolume.set(date, current)
    })

    const dailyVolumeArray = Array.from(dailyVolume.entries())
      .map(([date, volume]) => ({ date, ...volume }))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 30)

    return NextResponse.json({
      total_transactions: totalTransactions,
      total_points_awarded: totalPointsAwarded,
      total_points_spent: totalPointsSpent,
      unique_users: uniqueUsers,
      top_partners: topPartners,
      top_actions: topActions,
      daily_volume: dailyVolumeArray
    })

  } catch (error: any) {
    console.error('[v0] Loyalty stats error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
