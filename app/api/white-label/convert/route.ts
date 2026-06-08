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
    const { brand_id, amount } = body

    if (!brand_id || !amount) {
      return NextResponse.json(
        { error: 'brand_id and amount are required' },
        { status: 400 }
      )
    }

    if (amount <= 0) {
      return NextResponse.json(
        { error: 'Amount must be positive' },
        { status: 400 }
      )
    }

    // Execute conversion
    const { data: result, error: convError } = await supabase.rpc(
      'convert_white_label_to_airpoints',
      {
        p_brand_id: brand_id,
        p_user_id: user.id,
        p_brand_points: amount
      }
    )

    if (convError) {
      if (convError.message.includes('Insufficient balance')) {
        return NextResponse.json(
          { error: 'Insufficient balance' },
          { status: 400 }
        )
      }
      throw convError
    }

    return NextResponse.json({
      success: true,
      ...result
    })

  } catch (error) {
    console.error('[v0] Error converting points:', error)
    return NextResponse.json(
      { error: 'Failed to convert points' },
      { status: 500 }
    )
  }
}
