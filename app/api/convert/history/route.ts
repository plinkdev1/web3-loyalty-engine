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

    // Get query parameters
    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get('limit') || '20')
    const offset = parseInt(searchParams.get('offset') || '0')
    const status = searchParams.get('status')

    // Build query
    let query = supabase
      .from('token_conversions')
      .select(`
        id,
        airpoints_amount,
        token_amount,
        conversion_fee,
        fee_percentage,
        user_tier,
        tx_digest,
        status,
        error_message,
        completed_at,
        created_at,
        tokens_config:token_id (
          id,
          token_name,
          symbol,
          display_name,
          network,
          contract_address
        )
      `, { count: 'exact' })
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    // Filter by status if provided
    if (status) {
      query = query.eq('status', status)
    }

    const { data: conversions, error: queryError, count } = await query

    if (queryError) {
      console.error('[v0] Conversion history query error:', queryError)
      return NextResponse.json(
        { error: 'Failed to fetch conversion history' },
        { status: 500 }
      )
    }

    // Get aggregate stats
    const { data: stats, error: statsError } = await supabase
      .from('token_conversions')
      .select('airpoints_amount, token_amount, conversion_fee, status')
      .eq('user_id', user.id)
      .eq('status', 'completed')

    if (statsError) {
      console.error('[v0] Stats query error:', statsError)
    }

    const totalConversions = stats?.length || 0
    const totalAirpointsConverted = stats?.reduce((sum, c) => sum + (c.airpoints_amount || 0), 0) || 0
    const totalFesPaid = stats?.reduce((sum, c) => sum + (c.conversion_fee || 0), 0) || 0
    const totalTokensReceived = stats?.reduce((sum, c) => sum + (c.token_amount || 0), 0) || 0

    return NextResponse.json({
      conversions: conversions || [],
      pagination: {
        total: count || 0,
        limit,
        offset,
        hasMore: (offset + limit) < (count || 0),
      },
      stats: {
        total_conversions: totalConversions,
        total_airpoints_converted: totalAirpointsConverted,
        total_fees_paid: totalFesPaid,
        total_tokens_received: parseFloat(totalTokensReceived.toFixed(8)),
      },
    })
  } catch (error) {
    console.error('[v0] Conversion history error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch conversion history' },
      { status: 500 }
    )
  }
}
