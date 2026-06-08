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
    const { stake_id } = body

    if (!stake_id) {
      return NextResponse.json(
        { error: 'stake_id is required' },
        { status: 400 }
      )
    }

    const { data: rewardAmount, error: claimError } = await supabase.rpc(
      'claim_stake_rewards',
      {
        p_stake_id: stake_id,
        p_user_id: user.id
      }
    )

    if (claimError) {
      if (claimError.message.includes('Must wait')) {
        return NextResponse.json(
          { error: 'Must wait at least 1 day between claims' },
          { status: 400 }
        )
      }
      throw claimError
    }

    return NextResponse.json({
      success: true,
      reward_amount: rewardAmount
    })

  } catch (error) {
    console.error('[v0] Error claiming rewards:', error)
    return NextResponse.json(
      { error: 'Failed to claim rewards' },
      { status: 500 }
    )
  }
}
