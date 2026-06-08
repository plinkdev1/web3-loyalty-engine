import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import * as bcrypt from 'bcryptjs'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET - List all partners (admin only)
export async function GET(request: NextRequest) {
  try {
    // 1. Verify admin
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Missing authorization' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    // Check admin role
    const { data: role } = await supabase
      .from('airpoints_roles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (!role || role.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // 2. Get partners with stats
    const { data: partners, error: partnersError } = await supabase
      .from('loyalty_partners')
      .select(`
        id,
        partner_name,
        is_active,
        rate_limit_per_minute,
        created_at,
        metadata
      `)
      .order('created_at', { ascending: false })

    if (partnersError) {
      return NextResponse.json({ error: 'Failed to fetch partners' }, { status: 500 })
    }

    // Get transaction stats for each partner
    const partnersWithStats = await Promise.all(
      (partners || []).map(async (partner) => {
        const { data: stats } = await supabase
          .from('loyalty_transactions')
          .select('points_amount')
          .eq('partner_id', partner.id)
          .eq('status', 'completed')

        const totalTransactions = stats?.length || 0
        const totalPointsAwarded = stats?.reduce((sum, tx) => sum + tx.points_amount, 0) || 0

        return {
          ...partner,
          total_transactions: totalTransactions,
          total_points_awarded: totalPointsAwarded
        }
      })
    )

    return NextResponse.json({ partners: partnersWithStats })

  } catch (error: any) {
    console.error('[v0] Admin partners list error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Create new partner (admin only)
export async function POST(request: NextRequest) {
  try {
    // 1. Verify admin
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Missing authorization' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    const { data: role } = await supabase
      .from('airpoints_roles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (!role || role.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // 2. Parse request body
    const body = await request.json()
    const { partner_name, webhook_url, allowed_origins, rate_limit_per_minute, metadata } = body

    if (!partner_name) {
      return NextResponse.json({ error: 'partner_name is required' }, { status: 400 })
    }

    // 3. Generate API credentials
    const partnerKey = 'pk_live_' + generateRandomString(32)
    const apiSecret = 'sk_live_' + generateRandomString(32)
    const apiSecretHash = await bcrypt.hash(apiSecret, 10)

    // 4. Create partner
    const { data: partner, error: createError } = await supabase
      .from('loyalty_partners')
      .insert({
        partner_name,
        partner_key: partnerKey,
        api_secret_hash: apiSecretHash,
        webhook_url: webhook_url || null,
        allowed_origins: allowed_origins || [],
        rate_limit_per_minute: rate_limit_per_minute || 60,
        metadata: metadata || {}
      })
      .select()
      .single()

    if (createError) {
      if (createError.code === '23505') { // Unique violation
        return NextResponse.json({ error: 'Partner name already exists' }, { status: 400 })
      }
      return NextResponse.json({ error: 'Failed to create partner' }, { status: 500 })
    }

    return NextResponse.json({
      partner_id: partner.id,
      partner_key: partnerKey,
      api_secret: apiSecret,
      message: 'Partner created successfully. Save the API secret - it will not be shown again.'
    }, { status: 201 })

  } catch (error: any) {
    console.error('[v0] Create partner error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

function generateRandomString(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let result = ''
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}
