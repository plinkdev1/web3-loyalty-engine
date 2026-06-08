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

    // Verify partner API key
    const { data: partner } = await supabase
      .from('loyalty_partners')
      .select('id, partner_name, white_label_brands(id)')
      .eq('api_key', token)
      .eq('is_active', true)
      .single()

    if (!partner) {
      return NextResponse.json({ error: 'Invalid API key' }, { status: 401 })
    }

    const body = await req.json()
    const { brand_id, user_id, amount, description, metadata } = body

    if (!brand_id || !user_id || !amount) {
      return NextResponse.json(
        { error: 'brand_id, user_id, and amount are required' },
        { status: 400 }
      )
    }

    if (amount <= 0) {
      return NextResponse.json(
        { error: 'Amount must be positive' },
        { status: 400 }
      )
    }

    // Verify brand belongs to partner
    const { data: brand } = await supabase
      .from('white_label_brands')
      .select('id')
      .eq('id', brand_id)
      .eq('partner_id', partner.id)
      .eq('is_active', true)
      .single()

    if (!brand) {
      return NextResponse.json(
        { error: 'Brand not found or not owned by partner' },
        { status: 403 }
      )
    }

    // Process transaction
    const { data: txId, error: txError } = await supabase.rpc(
      'process_white_label_transaction',
      {
        p_brand_id: brand_id,
        p_user_id: user_id,
        p_amount: amount,
        p_transaction_type: 'earn',
        p_description: description || `Earned ${amount} points`,
        p_metadata: metadata || {}
      }
    )

    if (txError) throw txError

    return NextResponse.json({
      success: true,
      transaction_id: txId,
      amount_awarded: amount
    })

  } catch (error) {
    console.error('[v0] Error processing white-label earn:', error)
    return NextResponse.json(
      { error: 'Failed to process transaction' },
      { status: 500 }
    )
  }
}
