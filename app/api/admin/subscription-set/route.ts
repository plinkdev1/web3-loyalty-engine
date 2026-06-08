import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// Admin-only endpoint to set user subscription for testing
// POST /api/admin/subscription-set
// Body: { tier: 'free' | 'pro' | 'pro_plus' }

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { tier } = body

    console.log('[v0] Admin subscription endpoint called with tier:', tier)

    if (!tier || !['free', 'pro', 'pro_plus'].includes(tier)) {
      console.error('[v0] Invalid tier:', tier)
      return NextResponse.json(
        { error: 'Invalid tier. Must be: free, pro, or pro_plus', success: false },
        { status: 400 }
      )
    }

    // Verify admin authorization
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      console.error('[v0] No bearer token provided')
      return NextResponse.json({ error: 'Unauthorized - no bearer token', success: false }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

    const supabase = createClient(supabaseUrl, supabaseAnonKey)
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

    // Get authenticated user using the provided token
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    
    if (authError || !user) {
      console.error('[v0] Auth error:', authError)
      return NextResponse.json({ error: 'Unauthorized - invalid token', success: false }, { status: 401 })
    }

    console.log('[v0] Authenticated user:', user.id, user.email)

    // Check if user is admin by checking ADMIN_EMAILS environment variable
    // or by checking if they're in the user_roles table
    const adminEmails = (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim()).filter(Boolean)
    
    console.log('[v0] Admin emails from env:', adminEmails)

    let isAdmin = user.email && adminEmails.includes(user.email)
    
    // If no admin emails are configured, check the database
    if (!isAdmin && adminEmails.length === 0) {
      console.log('[v0] No ADMIN_EMAILS configured, checking database for admin role...')
      const { data: roleData, error: roleError } = await supabaseAdmin
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .eq('role', 'admin')
        .single()
        .catch(() => ({ data: null, error: null }))

      isAdmin = !!roleData
      console.log('[v0] Database admin check result:', isAdmin)
    }
    
    console.log('[v0] Admin check - Email:', user.email, 'Is admin:', isAdmin)

    if (!isAdmin) {
      console.warn(`[v0] Non-admin user ${user.id} (${user.email}) attempted to set subscription`)
      return NextResponse.json({ error: 'Admin access required', success: false }, { status: 403 })
    }

    // Set subscription for the authenticated admin user
    const now = new Date().toISOString()
    const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()

    console.log('[v0] Upserting subscription for user:', user.id, 'tier:', tier)

    // First, try to insert; if it fails (duplicate), update instead
    let { data: existingData, error: checkError } = await supabaseAdmin
      .from('user_subscriptions')
      .select('id')
      .eq('user_id', user.id)
      .single()

    let data: any
    let error: any

    if (existingData) {
      // User already has subscription, update it
      console.log('[v0] Updating existing subscription for user:', user.id)
      const result = await supabaseAdmin
        .from('user_subscriptions')
        .update({
          tier,
          status: 'active',
          current_period_start: now,
          current_period_end: futureDate,
          updated_at: now,
        })
        .eq('user_id', user.id)
        .select()
        .single()

      data = result.data
      error = result.error
    } else {
      // New user subscription, insert it
      console.log('[v0] Creating new subscription for user:', user.id)
      const result = await supabaseAdmin
        .from('user_subscriptions')
        .insert({
          user_id: user.id,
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

      data = result.data
      error = result.error
    }

    if (error) {
      console.error('[v0] Database error:', error)
      throw new Error(`Database error: ${error.message || JSON.stringify(error)}`)
    }

    console.log('[v0] Admin subscription set successfully:', data)

    return NextResponse.json({
      success: true,
      tier,
      message: `Successfully set subscription to ${tier.toUpperCase()} for testing. Refresh your browser to see changes.`,
      subscription: data,
    }, { status: 200 })
  } catch (err) {
    console.error('[v0] Error setting admin subscription:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error', success: false },
      { status: 500 }
    )
  }
}
