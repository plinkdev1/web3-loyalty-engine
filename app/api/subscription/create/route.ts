import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createSubscription } from '@/lib/subscription-service'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { tier, payment_method, email } = body

    if (!tier || !['pro', 'pro_plus'].includes(tier)) {
      return NextResponse.json({ error: 'Invalid tier', success: false }, { status: 400 })
    }

    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized', success: false }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const supabase = createClient(supabaseUrl, supabaseAnonKey)

    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized', success: false }, { status: 401 })
    }

    const result = await createSubscription(user.id, tier as 'pro' | 'pro_plus', payment_method || 'card', email || user.email || '', supabase)

    if (!result.success) {
      return NextResponse.json({ error: result.error, success: false }, { status: 400 })
    }

    console.log(`[v0] Subscription created: user ${user.id}, tier ${tier}`)
    return NextResponse.json(result, { status: 200 })
  } catch (err) {
    console.error('[v0] Error creating subscription:', err)
    return NextResponse.json({ error: 'Internal server error', success: false }, { status: 500 })
  }
}
