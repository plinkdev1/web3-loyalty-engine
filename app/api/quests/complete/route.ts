import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const supabase = createClient(supabaseUrl, supabaseAnonKey)

    // Get authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token)

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { quest_id } = body
    const user_id = user.id

    if (!quest_id) {
      return NextResponse.json({ error: 'quest_id required' }, { status: 400 })
    }

    // Get quest details
    const { data: quest } = await supabase
      .from('quests')
      .select('*')
      .eq('id', quest_id)
      .single()

    if (!quest) {
      return NextResponse.json({ error: 'Quest not found' }, { status: 404 })
    }

    // Check if already completed
    const { data: userQuest } = await supabase
      .from('user_quests')
      .select('*')
      .eq('user_id', user_id)
      .eq('quest_id', quest_id)
      .single()

    if (userQuest?.status === 'completed') {
      return NextResponse.json({ error: 'Quest already completed' }, { status: 400 })
    }

    // Update or create user quest
    await supabase
      .from('user_quests')
      .upsert({
        user_id,
        quest_id,
        status: 'completed',
        completed_at: new Date().toISOString(),
        points_earned: quest.points,
      })

    // Award points to Airpoints balance with multiplier support
    const serviceRoleClient = createClient(
      supabaseUrl,
      process.env.SUPABASE_SERVICE_ROLE_KEY || ''
    )

    // Fetch user's subscription multiplier
    let multiplier = 1.0
    try {
      const { data: subData } = await serviceRoleClient
        .from('user_subscriptions')
        .select('tier')
        .eq('user_id', user_id)
        .single()

      if (subData?.tier === 'pro') multiplier = 1.5
      if (subData?.tier === 'pro_plus') multiplier = 2.0
    } catch (err) {
      console.log('[v0] Using default multiplier for quest')
    }

    const basePoints = quest.points
    const multipliedPoints = Math.floor(basePoints * multiplier)

    // Create Airpoints transaction
    const { error: txError } = await serviceRoleClient
      .from('airpoints_transactions')
      .insert({
        user_id,
        action_type: 'earn',
        source_app: 'quests',
        base_points: basePoints,
        multiplier_applied: multiplier,
        final_points: multipliedPoints,
        status: 'completed',
        description: `Quest completed: ${quest.title}`,
      })

    if (txError) throw txError

    // Update balance
    const { data: balance } = await serviceRoleClient
      .from('airpoints_balances')
      .select('balance, lifetime_earned')
      .eq('user_id', user_id)
      .single()

    const currentBalance = balance?.balance || 0
    const lifetimeEarned = balance?.lifetime_earned || 0
    const newBalance = currentBalance + multipliedPoints
    const newLifetimeEarned = lifetimeEarned + multipliedPoints

    const { error: updateError } = await serviceRoleClient
      .from('airpoints_balances')
      .upsert({
        user_id,
        balance: newBalance,
        lifetime_earned: newLifetimeEarned,
        updated_at: new Date().toISOString(),
      })

    if (updateError) throw updateError

    console.log(`[v0] Quest completed: ${quest.title}, awarded ${multipliedPoints} pts to user ${user_id}`)

    return NextResponse.json({
      success: true,
      points_awarded: multipliedPoints,
      multiplier,
      quest_id,
      message: `Congratulations! You completed "${quest.title}" and earned ${multipliedPoints} Airpoints (${multiplier}x multiplier)!`,
    })
  } catch (err) {
    console.error('[v0] Quest complete error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
