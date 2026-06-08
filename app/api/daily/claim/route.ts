import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { checkAndAwardDailyReward } from '@/lib/daily-rewards-service'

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

    // Check and award daily reward using service
    const result = await checkAndAwardDailyReward(user.id)

    if (!result.success) {
      return NextResponse.json(
        { 
          error: result.error, 
          current_streak: result.current_streak, 
          longest_streak: result.longest_streak 
        },
        { status: 400 },
      )
    }

    // Award points to user's Airpoints balance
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
        .eq('user_id', user.id)
        .single()

      if (subData?.tier === 'pro') multiplier = 1.5
      if (subData?.tier === 'pro_plus') multiplier = 2.0
    } catch (err) {
      console.log('[v0] Using default multiplier for daily reward')
    }

    const basePoints = 10
    const multipliedPoints = Math.floor(basePoints * multiplier)

    // Create Airpoints transaction
    const { error: txError } = await serviceRoleClient
      .from('airpoints_transactions')
      .insert({
        user_id: user.id,
        action_type: 'earn',
        source_app: 'daily_reward',
        base_points: basePoints,
        multiplier_applied: multiplier,
        final_points: multipliedPoints,
        status: 'completed',
      })

    if (txError) throw txError

    // Update balance
    const { data: balance } = await serviceRoleClient
      .from('airpoints_balances')
      .select('balance, lifetime_earned')
      .eq('user_id', user.id)
      .single()

    const currentBalance = balance?.balance || 0
    const lifetimeEarned = balance?.lifetime_earned || 0
    const newBalance = currentBalance + multipliedPoints
    const newLifetimeEarned = lifetimeEarned + multipliedPoints

    const { error: updateError } = await serviceRoleClient
      .from('airpoints_balances')
      .upsert({
        user_id: user.id,
        balance: newBalance,
        lifetime_earned: newLifetimeEarned,
        updated_at: new Date().toISOString(),
      })

    if (updateError) throw updateError

    console.log(`[v0] Daily reward claimed: ${multipliedPoints} pts for user ${user.id}, streak: ${result.current_streak}`)

    return NextResponse.json({
      success: true,
      points_awarded: multipliedPoints,
      current_streak: result.current_streak,
      longest_streak: result.longest_streak,
      multiplier: multiplier,
      message: `Congrats! You earned ${multipliedPoints} Airpoints (${multiplier}x multiplier) for your ${result.current_streak}-day streak!`,
    })
  } catch (err) {
    console.error('[v0] Daily claim error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

