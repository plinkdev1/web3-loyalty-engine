import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

    // Verify user identity with anon client
    const supabase = createClient(supabaseUrl, supabaseAnonKey)
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Use service role client to bypass RLS for reading subscription
    // (RLS policy subscription_read_own requires auth.uid() which is NULL
    //  on a bare server-side anon client, so the query returns no rows)
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

    const { data: subscription, error: subError } = await supabaseAdmin
      .from('user_subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .single()

    if (subError && subError.code !== 'PGRST116') {
      console.error('[v0] Error fetching subscription:', subError)
    }

    if (!subscription) {
      return NextResponse.json({
        tier: 'free',
        status: 'active',
        multiplier: 1.0,
        features: ['Basic Airpoints earning', 'Standard referral program', 'Email support']
      }, { status: 200 })
    }

    const multiplierMap = { free: 1.0, pro: 1.25, pro_plus: 1.5 } as const
    const tier = subscription.tier as keyof typeof multiplierMap
    const multiplier = multiplierMap[tier] || 1.0

    return NextResponse.json({
      tier: subscription.tier,
      status: subscription.status,
      multiplier,
      currentPeriodEnd: subscription.current_period_end,
      paymentMethod: subscription.payment_method,
    }, { status: 200 })
  } catch (err) {
    console.error('[v0] Error fetching subscription status:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
