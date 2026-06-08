import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

function makeClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

async function getAdminUser(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return null

  const supabase = makeClient()
  const { data: { user }, error } = await supabase.auth.getUser(token)
  if (error || !user) return null

  const { data } = await supabase
    .from('airpoints_roles')
    .select('role')
    .eq('user_id', user.id)
    .single()

  return data?.role === 'admin' ? user : null
}

export async function GET(request: NextRequest) {
  const adminUser = await getAdminUser(request)
  if (!adminUser) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const supabase = makeClient()
  const { data, error } = await supabase
    .from('marketplace_items')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[v0] Admin marketplace items error:', error)
    return NextResponse.json({ error: 'Failed to fetch items' }, { status: 500 })
  }
  return NextResponse.json({ items: data || [] })
}

export async function POST(request: NextRequest) {
  const adminUser = await getAdminUser(request)
  if (!adminUser) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const supabase = makeClient()
  const body = await request.json()
  const { name, description, category, item_type, cost_points, image_url, stock_total, min_tier } = body

  if (!name || !category || !cost_points) {
    return NextResponse.json({ error: 'name, category, and cost_points are required' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('marketplace_items')
    .insert({
      name,
      description,
      category,
      item_type: item_type || category,
      cost_points,
      image_url: image_url || null,
      stock_total: stock_total || null,
      stock_remaining: stock_total || null,
      min_tier: min_tier || 'free',
      created_by: adminUser.id,
    })
    .select()
    .single()

  if (error) {
    console.error('[v0] Create marketplace item error:', error)
    return NextResponse.json({ error: 'Failed to create item' }, { status: 500 })
  }

  // Initialize stats row
  await supabase.from('marketplace_stats').insert({ item_id: data.id }).select().single()

  return NextResponse.json(data, { status: 201 })
}

export async function PUT(request: NextRequest) {
  const adminUser = await getAdminUser(request)
  if (!adminUser) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const supabase = makeClient()
  const body = await request.json()
  const { id, ...updates } = body

  if (!id) return NextResponse.json({ error: 'Item ID required' }, { status: 400 })

  const { data, error } = await supabase
    .from('marketplace_items')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error('[v0] Update marketplace item error:', error)
    return NextResponse.json({ error: 'Failed to update item' }, { status: 500 })
  }
  return NextResponse.json(data)
}

export async function DELETE(request: NextRequest) {
  const adminUser = await getAdminUser(request)
  if (!adminUser) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const supabase = makeClient()
  const id = new URL(request.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Item ID required' }, { status: 400 })

  const { error } = await supabase.from('marketplace_items').delete().eq('id', id)
  if (error) {
    console.error('[v0] Delete marketplace item error:', error)
    return NextResponse.json({ error: 'Failed to delete item' }, { status: 500 })
  }
  return NextResponse.json({ success: true })
}
