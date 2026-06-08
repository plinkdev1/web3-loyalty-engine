import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '')
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check admin role
    const { data: adminRole } = await supabase
      .from('airpoints_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .single()

    if (!adminRole) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // Get all fees config
    const { data: fees, error: feesError } = await supabase
      .from('conversion_fees_config')
      .select(`
        *,
        tokens_config:token_id (
          token_name,
          symbol
        )
      `)
      .order('tier_name', { ascending: true })

    if (feesError) {
      console.error('[v0] Fees fetch error:', feesError)
      return NextResponse.json(
        { error: 'Failed to fetch fees' },
        { status: 500 }
      )
    }

    return NextResponse.json({ fees: fees || [] })
  } catch (error) {
    console.error('[v0] Fees list error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch fees' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '')
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check admin role
    const { data: adminRole } = await supabase
      .from('airpoints_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .single()

    if (!adminRole) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const { tier_name, token_id, fee_percentage } = await request.json()

    if (!tier_name || !token_id || typeof fee_percentage !== 'number') {
      return NextResponse.json(
        { error: 'tier_name, token_id, and fee_percentage are required' },
        { status: 400 }
      )
    }

    if (fee_percentage < 0 || fee_percentage > 100) {
      return NextResponse.json(
        { error: 'fee_percentage must be between 0 and 100' },
        { status: 400 }
      )
    }

    // Update fee
    const { data: updated, error: updateError } = await supabase
      .from('conversion_fees_config')
      .update({
        fee_percentage,
        updated_at: new Date().toISOString(),
      })
      .match({ tier_name, token_id })
      .select()
      .single()

    if (updateError) {
      console.error('[v0] Fee update error:', updateError)
      return NextResponse.json(
        { error: 'Failed to update fee' },
        { status: 400 }
      )
    }

    console.log('[v0] Fee updated:', {
      tier: tier_name,
      token_id,
      fee_percentage,
    })

    return NextResponse.json({
      message: 'Fee updated successfully',
      fee: updated,
    })
  } catch (error) {
    console.error('[v0] Fee update error:', error)
    return NextResponse.json(
      { error: 'Failed to update fee' },
      { status: 500 }
    )
  }
}
