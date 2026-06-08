import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // 1. Verify admin
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Missing authorization' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    const { data: { user } } = await supabase.auth.getUser(token)
    
    if (!user) {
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

    // 2. Parse update data
    const body = await request.json()
    const updates: any = {}

    if (body.is_active !== undefined) updates.is_active = body.is_active
    if (body.rate_limit_per_minute) updates.rate_limit_per_minute = body.rate_limit_per_minute
    if (body.webhook_url !== undefined) updates.webhook_url = body.webhook_url
    if (body.allowed_origins) updates.allowed_origins = body.allowed_origins
    if (body.metadata) updates.metadata = body.metadata

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
    }

    // 3. Update partner
    const { data: partner, error: updateError } = await supabase
      .from('loyalty_partners')
      .update(updates)
      .eq('id', params.id)
      .select()
      .single()

    if (updateError) {
      return NextResponse.json({ error: 'Failed to update partner' }, { status: 500 })
    }

    if (!partner) {
      return NextResponse.json({ error: 'Partner not found' }, { status: 404 })
    }

    return NextResponse.json({ 
      success: true, 
      partner: {
        id: partner.id,
        partner_name: partner.partner_name,
        is_active: partner.is_active,
        rate_limit_per_minute: partner.rate_limit_per_minute
      }
    })

  } catch (error: any) {
    console.error('[v0] Update partner error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
