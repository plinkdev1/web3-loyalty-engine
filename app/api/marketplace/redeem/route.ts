import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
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

    const body = await request.json()
    const { itemId, deliveryAddress } = body

    if (!itemId) {
      return NextResponse.json({ error: 'Item ID required' }, { status: 400 })
    }

    // Get item details
    const { data: item, error: itemError } = await supabase
      .from('marketplace_items')
      .select('*')
      .eq('id', itemId)
      .eq('active', true)
      .single()

    if (itemError || !item) {
      return NextResponse.json({ error: 'Item not found or unavailable' }, { status: 404 })
    }

    // Check user balance
    const { data: balance, error: balanceError } = await supabase
      .from('airpoints_balances')
      .select('balance')
      .eq('user_id', user.id)
      .single()

    if (balanceError || !balance) {
      return NextResponse.json({ error: 'Balance not found' }, { status: 400 })
    }

    if (balance.balance < item.cost_points) {
      return NextResponse.json({ error: 'Insufficient Airpoints' }, { status: 400 })
    }

    // Check stock
    if (item.stock_total != null && item.stock_remaining != null && item.stock_remaining <= 0) {
      return NextResponse.json({ error: 'Item out of stock' }, { status: 400 })
    }

    // Create redemption record
    const { data: redemption, error: redeemError } = await supabase
      .from('marketplace_redemptions')
      .insert({
        user_id: user.id,
        item_id: itemId,
        points_spent: item.cost_points,
        delivery_address: deliveryAddress || null,
        fulfillment_status: 'pending',
      })
      .select()
      .single()

    if (redeemError) throw redeemError

    // Deduct balance safely
    await supabase
      .from('airpoints_balances')
      .update({ balance: balance.balance - item.cost_points })
      .eq('user_id', user.id)

    // Update stock if tracked
    if (item.stock_remaining != null) {
      await supabase
        .from('marketplace_items')
        .update({ stock_remaining: item.stock_remaining - 1 })
        .eq('id', itemId)
    }

    // Log analytics event
    await supabase
      .from('user_analytics_events')
      .insert({
        user_id: user.id,
        event_type: 'spend_marketplace',
        points_amount: item.cost_points,
        metadata: { item_id: itemId, category: item.category },
      })

    return NextResponse.json({
      success: true,
      redemption,
      message: 'Item redeemed successfully',
    })
  } catch (error) {
    console.error('[v0] Marketplace redeem error:', error)
    return NextResponse.json({ error: 'Failed to redeem item' }, { status: 500 })
  }
}
