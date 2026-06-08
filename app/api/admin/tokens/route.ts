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
    const { data: adminRole, error: roleError } = await supabase
      .from('airpoints_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .single()

    if (!adminRole || roleError?.code === 'PGRST116') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // Get all tokens
    const { data: tokens, error: tokensError } = await supabase
      .from('tokens_config')
      .select('*')
      .order('created_at', { ascending: false })

    if (tokensError) {
      console.error('[v0] Tokens fetch error:', tokensError)
      return NextResponse.json(
        { error: 'Failed to fetch tokens' },
        { status: 500 }
      )
    }

    return NextResponse.json({ tokens: tokens || [] })
  } catch (error) {
    console.error('[v0] Token list error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch tokens' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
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
    const { data: adminRole, error: roleError } = await supabase
      .from('airpoints_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .single()

    if (!adminRole || roleError?.code === 'PGRST116') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const {
      token_name,
      display_name,
      symbol,
      network,
      contract_address,
      conversion_rate,
      min_conversion_amount,
      max_conversion_amount,
    } = await request.json()

    // Validate required fields
    if (!token_name || !display_name || !symbol || !network || !contract_address || !conversion_rate) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Insert new token
    const { data: newToken, error: insertError } = await supabase
      .from('tokens_config')
      .insert([
        {
          token_name,
          display_name,
          symbol,
          network,
          contract_address,
          conversion_rate,
          min_conversion_amount: min_conversion_amount || 100,
          max_conversion_amount: max_conversion_amount || 50000,
          is_active: true,
        },
      ])
      .select()
      .single()

    if (insertError) {
      console.error('[v0] Token insert error:', insertError)
      return NextResponse.json(
        { error: insertError.message || 'Failed to create token' },
        { status: 400 }
      )
    }

    // Insert default fees for all tiers
    const tiers = ['Bronze', 'Silver', 'Gold', 'Platinum']
    const fees = [3.0, 2.0, 1.0, 0.0]

    for (let i = 0; i < tiers.length; i++) {
      await supabase
        .from('conversion_fees_config')
        .insert([
          {
            tier_name: tiers[i],
            token_id: newToken.id,
            fee_percentage: fees[i],
          },
        ])
    }

    console.log('[v0] Token created successfully:', newToken.token_name)

    return NextResponse.json(
      { message: 'Token created successfully', token: newToken },
      { status: 201 }
    )
  } catch (error) {
    console.error('[v0] Token creation error:', error)
    return NextResponse.json(
      { error: 'Failed to create token' },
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
    const { data: adminRole, error: roleError } = await supabase
      .from('airpoints_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .single()

    if (!adminRole || roleError?.code === 'PGRST116') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const { id, is_active, conversion_rate } = await request.json()

    if (!id) {
      return NextResponse.json(
        { error: 'Token ID is required' },
        { status: 400 }
      )
    }

    // Build update object
    const updateData: any = { updated_at: new Date().toISOString() }
    if (typeof is_active === 'boolean') {
      updateData.is_active = is_active
    }
    if (conversion_rate !== undefined) {
      updateData.conversion_rate = conversion_rate
    }

    const { data: updatedToken, error: updateError } = await supabase
      .from('tokens_config')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (updateError) {
      console.error('[v0] Token update error:', updateError)
      return NextResponse.json(
        { error: 'Failed to update token' },
        { status: 400 }
      )
    }

    console.log('[v0] Token updated:', updatedToken.token_name)

    return NextResponse.json({
      message: 'Token updated successfully',
      token: updatedToken,
    })
  } catch (error) {
    console.error('[v0] Token update error:', error)
    return NextResponse.json(
      { error: 'Failed to update token' },
      { status: 500 }
    )
  }
}
