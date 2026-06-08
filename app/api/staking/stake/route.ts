import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization')
    const token = authHeader?.replace('Bearer ', '')

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    const body = await req.json()
    const { pool_id, amount } = body

    if (!pool_id || !amount) {
      return NextResponse.json(
        { error: 'pool_id and amount are required' },
        { status: 400 }
      )
    }

    if (amount <= 0) {
      return NextResponse.json(
        { error: 'Amount must be positive' },
        { status: 400 }
      )
    }

    const { data: stakeId, error: stakeError } = await supabase.rpc(
      'create_stake_position',
      {
        p_user_id: user.id,
        p_pool_id: pool_id,
        p_amount: amount
      }
    )

    if (stakeError) {
      if (stakeError.message.includes('Insufficient balance')) {
        return NextResponse.json(
          { error: 'Insufficient Airpoints balance' },
          { status: 400 }
        )
      }
      if (stakeError.message.includes('minimum stake')) {
        return NextResponse.json(
          { error: 'Amount below minimum stake' },
          { status: 400 }
        )
      }
      throw stakeError
    }

    return NextResponse.json({
      success: true,
      stake_id: stakeId
    })

  } catch (error) {
    console.error('[v0] Error creating stake:', error)
    return NextResponse.json(
      { error: 'Failed to create stake' },
      { status: 500 }
    )
  }
}

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization')
    const token = authHeader?.replace('Bearer ', '')

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    const { data: stakes, error } = await supabase
      .from('airpoints_stakes')
      .select(`
        *,
        airpoints_stake_pools (
          pool_name,
          lock_duration_days,
          apr_boost
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({ stakes })

  } catch (error) {
    console.error('[v0] Error fetching stakes:', error)
    return NextResponse.json(
      { error: 'Failed to fetch stakes' },
      { status: 500 }
    )
  }
}
