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

    // Get tier progression history
    const { data: history, error: historyError } = await supabase
      .from('user_tier_history')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (historyError) {
      return NextResponse.json({ error: 'History not found' }, { status: 404 })
    }

    // Get perk unlock history
    const { data: perkHistory, error: perkError } = await supabase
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

    if (perkError) {
      console.error('[v0] Error fetching perk history:', perkError)
    }

    return NextResponse.json({
      success: true,
      tier_upgrades: history || [],
      perk_unlocks: perkHistory || [],
    })
  } catch (error) {
    console.error('[v0] Tier history error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
