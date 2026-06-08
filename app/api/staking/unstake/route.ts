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

    const { data: result, error: unstakeError } = await supabase.rpc(
      'unstake_position',
      {
        p_stake_id: stake_id,
        p_user_id: user.id
      }
    )

    if (unstakeError) throw unstakeError

    return NextResponse.json({
      success: true,
      ...result
    })

  } catch (error) {
    console.error('[v0] Error unstaking:', error)
    return NextResponse.json(
      { error: 'Failed to unstake' },
      { status: 500 }
    )
  }
}
