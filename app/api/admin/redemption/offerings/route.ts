import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

async function checkAdmin(token: string) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: { user }, error } = await supabase.auth.getUser(token)
  if (error || !user) return null

  const { data: role } = await supabase
    .from('airpoints_roles')
    .select('role')
    .eq('user_id', user.id)
    .single()

  return role?.role === 'admin' ? user : null
}

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization')
    const token = authHeader?.replace('Bearer ', '')

    if (!token || !(await checkAdmin(token))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data: offerings, error } = await supabase
      .from('redemption_offerings')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({ offerings })

  } catch (error) {
    console.error('[v0] Error fetching offerings:', error)
    return NextResponse.json(
      { error: 'Failed to fetch offerings' },
      { status: 500 }
    )
  }
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization')
    const token = authHeader?.replace('Bearer ', '')

    if (!token || !(await checkAdmin(token))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const body = await req.json()
    const {
      partner_id,
      name,
      description,
      offering_type,
      points_cost,
      fulfillment_method,
      webhook_url,
      tier_required,
      stock_quantity,
      image_url,
      metadata
    } = body

    if (!partner_id || !name || !offering_type || !points_cost || !fulfillment_method) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const { data: offering, error } = await supabase
      .from('redemption_offerings')
      .insert({
        partner_id,
        name,
        description,
        offering_type,
        points_cost,
        fulfillment_method,
        webhook_url,
        tier_required,
        stock_quantity,
        image_url,
        metadata,
        is_active: true
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ offering })

  } catch (error) {
    console.error('[v0] Error creating offering:', error)
    return NextResponse.json(
      { error: 'Failed to create offering' },
      { status: 500 }
    )
  }
}

export async function PUT(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization')
    const token = authHeader?.replace('Bearer ', '')

    if (!token || !(await checkAdmin(token))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const body = await req.json()
    const { id, ...updates } = body

    if (!id) {
      return NextResponse.json(
        { error: 'Offering ID is required' },
        { status: 400 }
      )
    }

    const { data: offering, error } = await supabase
      .from('redemption_offerings')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ offering })

  } catch (error) {
    console.error('[v0] Error updating offering:', error)
    return NextResponse.json(
      { error: 'Failed to update offering' },
      { status: 500 }
    )
  }
}
