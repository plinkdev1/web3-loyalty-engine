import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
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

    const body = await request.json()
    const { perkId } = body

    if (!perkId) {
      return NextResponse.json({ error: 'Perk ID required' }, { status: 400 })
    }

    // Get perk details
    const { data: perk, error: perkError } = await supabase
      .from('burn_perks')
      .select('*')
      .eq('id', perkId)
      .eq('active', true)
      .single()

    if (perkError || !perk) {
      return NextResponse.json({ error: 'Perk not found' }, { status: 404 })
    }

    // Check if already unlocked
    const { data: existing } = await supabase
      .from('user_burned_points')
      .select('id')
      .eq('user_id', user.id)
      .eq('perk_id', perkId)
      .maybeSingle()

    if (existing) {
      return NextResponse.json({ error: 'Perk already unlocked' }, { status: 400 })
    }

    // Check balance
    const { data: balance, error: balError } = await supabase
      .from('airpoints_balances')
      .select('balance')
      .eq('user_id', user.id)
      .single()

    if (balError || !balance) {
      return NextResponse.json({ error: 'Balance not found' }, { status: 400 })
    }

    if (balance.balance < perk.cost_points) {
      return NextResponse.json({ error: 'Insufficient Airpoints' }, { status: 400 })
    }

    // Create burn record
    const { data: burned, error: burnError } = await supabase
      .from('user_burned_points')
      .insert({
        user_id: user.id,
        perk_id: perkId,
        points_burned: perk.cost_points,
      })
      .select()
      .single()

    if (burnError) throw burnError

    // Deduct balance
    await supabase
      .from('airpoints_balances')
      .update({ balance: balance.balance - perk.cost_points })
      .eq('user_id', user.id)

    // Log analytics event
    await supabase
      .from('user_analytics_events')
      .insert({
        user_id: user.id,
        event_type: 'burn',
        points_amount: perk.cost_points,
        metadata: { perk_id: perkId, perk_name: perk.name },
      })

    return NextResponse.json({
      success: true,
      burned,
      message: `Perk "${perk.name}" unlocked successfully!`,
    })
  } catch (error) {
    console.error('[v0] Burn execute error:', error)
    return NextResponse.json({ error: 'Failed to burn points' }, { status: 500 })
  }
}
