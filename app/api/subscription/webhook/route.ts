import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { validateStripeWebhook, stripe } from '@/lib/subscription-service'

export async function POST(request: NextRequest) {
  try {
    const signature = request.headers.get('stripe-signature')
    if (!signature) {
      return NextResponse.json({ error: 'Missing signature' }, { status: 400 })
    }

    const body = await request.text()
    const event = await validateStripeWebhook(body, signature)

    if (!event) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
    const supabase = createClient(supabaseUrl, supabaseServiceRoleKey)

    switch (event.type) {
      case 'customer.subscription.updated':
        {
          const subscription = event.data.object as any
          const userId = subscription.metadata?.userId

          if (userId) {
            await supabase
              .from('user_subscriptions')
              .update({
                status: subscription.status,
                current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
                updated_at: new Date().toISOString(),
              })
              .eq('stripe_subscription_id', subscription.id)

            console.log(`[v0] Subscription updated via webhook: ${userId}`)
          }
        }
        break

      case 'customer.subscription.deleted':
        {
          const subscription = event.data.object as any
          const userId = subscription.metadata?.userId

          if (userId) {
            await supabase
              .from('user_subscriptions')
              .update({
                status: 'canceled',
                canceled_at: new Date().toISOString(),
                updated_at: new ISOString(),
              })
              .eq('stripe_subscription_id', subscription.id)

            console.log(`[v0] Subscription deleted via webhook: ${userId}`)
          }
        }
        break

      case 'invoice.payment_succeeded':
        {
          const invoice = event.data.object as any
          console.log(`[v0] Payment succeeded: ${invoice.id}`)
        }
        break

      case 'invoice.payment_failed':
        {
          const invoice = event.data.object as any
          console.log(`[v0] Payment failed: ${invoice.id}`)
        }
        break
    }

    return NextResponse.json({ received: true }, { status: 200 })
  } catch (err) {
    console.error('[v0] Webhook error:', err)
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
