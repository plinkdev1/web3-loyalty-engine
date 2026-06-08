// ============================================================================
// API Route: POST /api/admin/tier-switch
// ============================================================================
// Admin-only tier switcher for testing premium features
// Requires admin role verified via session token
// Input: { tier: 'free' | 'pro' | 'pro_plus', user_id }
// Returns: { success, tier, message }

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { tier, user_id } = body

    if (!tier || !['free', 'pro', 'pro_plus'].includes(tier)) {
      return NextResponse.json(
        { error: 'Invalid tier. Must be: free, pro, or pro_plus', success: false },
        { status: 400 }
      )
    }

    if (!user_id) {
      return NextResponse.json({ error: 'user_id required', success: false }, { status: 400 })
    }

    // Verify authorization
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized', success: false }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

    // Verify user identity with anon client
    const supabase = createClient(supabaseUrl, supabaseAnonKey)
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser(token)

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Unauthorized - invalid token', success: false }, { status: 401 })
    }

    // Use service role for all DB operations (bypasses RLS)
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

    // Verify user is admin
    const { data: roleData } = await supabaseAdmin
      .from('airpoints_roles')
      .select('role')
      .eq('user_id', authUser.id)
      .single()

    if (!roleData || roleData.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required', success: false }, { status: 403 })
    }

    // Update subscription tier
    const now = new Date().toISOString()
    const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()

    // Check if subscription exists
    const { data: existingSubscription } = await supabaseAdmin
      .from('user_subscriptions')
      .select('id')
      .eq('user_id', user_id)
      .single()

    let result
    
    if (existingSubscription) {
      result = await supabaseAdmin
        .from('user_subscriptions')
        .update({
          tier,
          status: 'active',
          current_period_start: now,
          current_period_end: futureDate,
          updated_at: now,
        })
        .eq('user_id', user_id)
        .select()
        .single()
    } else {
      result = await supabaseAdmin
        .from('user_subscriptions')
        .insert({
          user_id,
          tier,
          status: 'active',
          payment_method: 'card',
          current_period_start: now,
          current_period_end: futureDate,
          created_at: now,
          updated_at: now,
        })
        .select()
        .single()
    }

    if (result.error) {
      throw new Error(`Database error: ${result.error.message}`)
    }

    return NextResponse.json(
      {
        success: true,
        tier,
        message: `Switched to ${tier.toUpperCase()} tier.`,
      },
      { status: 200 }
    )
  } catch (err) {
    console.error('[v0] Error in tier-switch:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error', success: false },
      { status: 500 }
    )
  }
}
