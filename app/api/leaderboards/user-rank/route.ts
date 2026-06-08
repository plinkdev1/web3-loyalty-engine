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

    const { data: entry, error } = await supabase
      .from('leaderboard_entries')
      .select('*')
      .eq('user_id', user.id)
      .single()

    if (error || !entry) {
      return NextResponse.json({ rank: null, message: 'Not ranked yet' })
    }

    // Get total count to compute percentile
    const { count } = await supabase
      .from('leaderboard_entries')
      .select('*', { count: 'exact', head: true })

    return NextResponse.json({
      ...entry,
      percentile: count ? Math.round(((count - entry.rank) / count) * 100) : null,
    })
  } catch (error) {
    console.error('[v0] User rank error:', error)
    return NextResponse.json({ error: 'Failed to fetch rank' }, { status: 500 })
  }
}
