import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function checkAdminRole(userId: string) {
  const { data, error } = await supabase
    .from('airpoints_roles')
    .select('role')
    .eq('user_id', userId)
    .eq('role', 'admin')
    .single()

  return !error && data?.role === 'admin'
}

// GET: Fetch tier configuration and perks
export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '')
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const isAdmin = await checkAdminRole(user.id)
    if (!isAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // Get all tiers
    const { data: tiers, error: tiersError } = await supabase
      .from('tier_thresholds')
      .select('*')
      .order('min_points', { ascending: true })

    if (tiersError) {
      return NextResponse.json({ error: 'Failed to fetch tiers' }, { status: 500 })
    }

    // Get all perks
    const { data: perks, error: perksError } = await supabase
      .from('tier_perks')
      .select('*')
      .order('tier_required, name', { ascending: true })

    if (perksError) {
      return NextResponse.json({ error: 'Failed to fetch perks' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      tiers,
      perks,
    })
  } catch (error) {
    console.error('[v0] Admin tier config GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST: Create or update perks
export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '')
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const isAdmin = await checkAdminRole(user.id)
    if (!isAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const body = await request.json()
    const { action, perk } = body

    if (action === 'create_perk') {
      const { data, error } = await supabase
        .from('tier_perks')
        .insert([perk])
        .select()

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({
        success: true,
        message: 'Perk created successfully',
        perk: data[0],
      })
    }

    if (action === 'update_perk') {
      const { data, error } = await supabase
        .from('tier_perks')
        .update(perk)
        .eq('id', perk.id)
        .select()

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({
        success: true,
        message: 'Perk updated successfully',
        perk: data[0],
      })
    }

    if (action === 'delete_perk') {
      const { error } = await supabase
        .from('tier_perks')
        .delete()
        .eq('id', perk.id)

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({
        success: true,
        message: 'Perk deleted successfully',
      })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('[v0] Admin tier config POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT: Update tier thresholds
export async function PUT(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '')
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const isAdmin = await checkAdminRole(user.id)
    if (!isAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const body = await request.json()
    const { tier } = body

    const { data, error } = await supabase
      .from('tier_thresholds')
      .update(tier)
      .eq('tier', tier.tier)
      .select()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: 'Tier threshold updated successfully',
      tier: data[0],
    })
  } catch (error) {
    console.error('[v0] Admin tier config PUT error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
