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
    const { offering_id, delivery_address } = body

    if (!offering_id) {
      return NextResponse.json(
        { error: 'offering_id is required' },
        { status: 400 }
      )
    }

    // Get offering details
    const { data: offering, error: offeringError } = await supabase
      .from('redemption_offerings')
      .select('*')
      .eq('id', offering_id)
      .eq('is_active', true)
      .single()

    if (offeringError || !offering) {
      return NextResponse.json(
        { error: 'Offering not found or inactive' },
        { status: 404 }
      )
    }

    // Check stock if limited
    if (offering.stock_quantity !== null && offering.stock_quantity <= 0) {
      return NextResponse.json(
        { error: 'Offering is out of stock' },
        { status: 400 }
      )
    }

    // Get user balance
    const { data: balance } = await supabase
      .from('airpoints_balances')
      .select('balance')
      .eq('user_id', user.id)
      .single()

    if (!balance || balance.balance < offering.points_cost) {
      return NextResponse.json(
        { error: 'Insufficient Airpoints balance' },
        { status: 400 }
      )
    }

    // Create redemption request
    const { data: request, error: requestError } = await supabase
      .from('redemption_requests')
      .insert({
        user_id: user.id,
        offering_id: offering.id,
        points_spent: offering.points_cost,
        delivery_address: delivery_address || null,
        status: 'pending',
        metadata: {
          offering_name: offering.name,
          offering_type: offering.offering_type,
          partner_id: offering.partner_id
        }
      })
      .select()
      .single()

    if (requestError) throw requestError

    // Deduct points
    const { error: deductError } = await supabase.rpc('execute_conversion', {
      p_user_id: user.id,
      p_airpoints_amount: offering.points_cost,
      p_token_amount: 0,
      p_token_id: null,
      p_tx_type: 'redemption'
    })

    if (deductError) {
      // Rollback request if deduction fails
      await supabase.from('redemption_requests').delete().eq('id', request.id)
      throw deductError
    }

    // Decrement stock if limited
    if (offering.stock_quantity !== null) {
      await supabase
        .from('redemption_offerings')
        .update({ stock_quantity: offering.stock_quantity - 1 })
        .eq('id', offering.id)
    }

    // Trigger webhook if configured
    if (offering.fulfillment_method === 'automatic' && offering.webhook_url) {
      const webhookPayload = {
        request_id: request.id,
        user_id: user.id,
        offering_id: offering.id,
        points_spent: offering.points_cost,
        delivery_address: delivery_address,
        timestamp: new Date().toISOString()
      }

      try {
        const webhookResponse = await fetch(offering.webhook_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(webhookPayload)
        })

        await supabase.from('redemption_webhook_logs').insert({
          request_id: request.id,
          partner_id: offering.partner_id,
          webhook_url: offering.webhook_url,
          payload: webhookPayload,
          response_status: webhookResponse.status,
          response_body: await webhookResponse.text()
        })

        if (webhookResponse.ok) {
          await supabase
            .from('redemption_requests')
            .update({ status: 'processing' })
            .eq('id', request.id)
        }
      } catch (webhookError) {
        console.error('[v0] Webhook error:', webhookError)
      }
    }

    return NextResponse.json({
      success: true,
      request_id: request.id,
      status: request.status,
      points_spent: offering.points_cost
    })

  } catch (error) {
    console.error('[v0] Error creating redemption request:', error)
    return NextResponse.json(
      { error: 'Failed to process redemption' },
      { status: 500 }
    )
  }
}
