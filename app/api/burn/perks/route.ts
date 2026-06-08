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

    // Fetch active perks
    const { data: perks, error } = await supabase
      .from('burn_perks')
      .select('*')
      .eq('active', true)
      .order('cost_points', { ascending: true })

    if (error) throw error

    // Fetch perks already unlocked by this user
    const { data: unlocked } = await supabase
      .from('user_burned_points')
      .select('perk_id')
      .eq('user_id', user.id)

    const unlockedIds = new Set((unlocked || []).map(u => u.perk_id))

    const enriched = (perks || []).map(p => ({
      ...p,
      already_unlocked: unlockedIds.has(p.id),
    }))

    return NextResponse.json({ perks: enriched })
  } catch (error) {
    console.error('[v0] Burn perks error:', error)
    return NextResponse.json({ error: 'Failed to fetch perks' }, { status: 500 })
  }
}
