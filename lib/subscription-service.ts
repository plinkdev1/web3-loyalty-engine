// ============================================================================
// Subscription Service Library
// ============================================================================
// Backend service functions for Premium Tier subscription management
// Handles: subscription creation, tier management, billing, multiplier logic

import { createClient } from '@supabase/supabase-js'
import Stripe from 'stripe'

// Types
export type SubscriptionTier = 'free' | 'pro' | 'pro_plus'
export type PaymentMethod = 'card' | 'airpoints'

export interface SubscriptionPlan {
  tier: SubscriptionTier
  name: string
  price: number // in cents
  currency: string
  interval: 'month'
  pointsCost: number
  multiplier: number
  features: string[]
  stripePriceId?: string
}

export interface UserSubscription {
  id: string
  user_id: string
  tier: SubscriptionTier
  status: 'active' | 'inactive' | 'trialing' | 'past_due' | 'canceled'
  payment_method: PaymentMethod
  stripe_customer_id?: string
  stripe_subscription_id?: string
  current_period_start: string
  current_period_end: string
  canceled_at?: string
  created_at: string
  updated_at: string
}

// Subscription Plans
export const SUBSCRIPTION_PLANS: Record<SubscriptionTier, SubscriptionPlan> = {
  free: {
    tier: 'free',
    name: 'Free',
    price: 0,
    currency: 'USD',
    interval: 'month',
    pointsCost: 0,
    multiplier: 1.0,
    features: [
      'Basic Airpoints earning',
      'Standard referral program',
      'Email support',
      'Basic profile',
    ],
  },
  pro: {
    tier: 'pro',
    name: 'Pro',
    price: 499, // $4.99
    currency: 'USD',
    interval: 'month',
    pointsCost: 5000,
    multiplier: 1.25,
    stripePriceId: process.env.STRIPE_PRICE_ID_PRO,
    features: [
      '1.25x Airpoints multiplier',
      'Priority support',
      'Advanced analytics',
      'Custom referral links',
      'Monthly rewards',
    ],
  },
  pro_plus: {
    tier: 'pro_plus',
    name: 'Pro Plus',
    price: 999, // $9.99
    currency: 'USD',
    interval: 'month',
    pointsCost: 15000,
    multiplier: 1.5,
    stripePriceId: process.env.STRIPE_PRICE_ID_PRO_PLUS,
    features: [
      '1.5x Airpoints multiplier',
      '24/7 priority support',
      'Advanced analytics & insights',
      'VIP marketplace access',
      'Early access to features',
      'Personal account manager',
    ],
  },
}

// Initialize Stripe
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-11-20',
})

// ============================================================================
// Database Functions
// ============================================================================

export async function getSubscriptionStatus(
  userId: string,
  supabase: ReturnType<typeof createClient>,
): Promise<UserSubscription | null> {
  try {
    const { data, error } = await supabase
      .from('user_subscriptions')
      .select('*')
      .eq('user_id', userId)
      .single()

    if (error && error.code !== 'PGRST116') {
      console.error('[v0] Error fetching subscription:', error)
      return null
    }

    return data as UserSubscription | null
  } catch (err) {
    console.error('[v0] Exception fetching subscription:', err)
    return null
  }
}

export async function createSubscription(
  userId: string,
  tier: SubscriptionTier,
  paymentMethod: PaymentMethod,
  email: string,
  supabase: ReturnType<typeof createClient>,
) {
  try {
    if (tier === 'free') {
      const { data, error } = await supabase
        .from('user_subscriptions')
        .insert({
          user_id: userId,
          tier: 'free',
          status: 'active',
          payment_method: 'card',
          current_period_start: new Date().toISOString(),
          current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        })
        .select()
        .single()

      if (error) throw error
      return { success: true, subscription: data, clientSecret: null }
    }

    // For paid tiers, setup Stripe
    const plan = SUBSCRIPTION_PLANS[tier]
    if (!plan.stripePriceId) {
      throw new Error(`Stripe price ID not configured for tier: ${tier}`)
    }

    // Create or get Stripe customer
    let stripeCustomer = await stripe.customers.create({
      email,
      metadata: { userId, tier },
    })

    // Create subscription in Stripe
    const stripeSubscription = await stripe.subscriptions.create({
      customer: stripeCustomer.id,
      items: [{ price: plan.stripePriceId }],
      payment_behavior: 'default_incomplete',
      payment_settings: {
        save_default_payment_method: 'on_subscription',
      },
      metadata: { userId, tier },
    })

    // Save to database
    const { data, error } = await supabase
      .from('user_subscriptions')
      .insert({
        user_id: userId,
        tier,
        status: 'active',
        payment_method: paymentMethod,
        stripe_customer_id: stripeCustomer.id,
        stripe_subscription_id: stripeSubscription.id,
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .select()
      .single()

    if (error) throw error

    // Log transaction
    await supabase.from('subscription_transactions').insert({
      user_id: userId,
      subscription_id: data.id,
      type: 'upgrade',
      from_tier: 'free',
      to_tier: tier,
      amount_paid: paymentMethod === 'card' ? plan.price : 0,
      airpoints_spent: paymentMethod === 'airpoints' ? plan.pointsCost : 0,
      payment_method: paymentMethod,
      stripe_charge_id: null,
    })

    return {
      success: true,
      subscription: data,
      clientSecret: (stripeSubscription as any).client_secret,
    }
  } catch (err) {
    console.error('[v0] Error creating subscription:', err)
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create subscription',
    }
  }
}

export async function upgradeSubscription(
  userId: string,
  newTier: SubscriptionTier,
  supabase: ReturnType<typeof createClient>,
) {
  try {
    const currentSubscription = await getSubscriptionStatus(userId, supabase)
    if (!currentSubscription) {
      return { success: false, error: 'No subscription found' }
    }

    const tierOrder = { free: 0, pro: 1, pro_plus: 2 }
    if (tierOrder[newTier] <= tierOrder[currentSubscription.tier as SubscriptionTier]) {
      return { success: false, error: 'Use downgrade for lower tiers' }
    }

    const newPlan = SUBSCRIPTION_PLANS[newTier]

    // Update Stripe if applicable
    if (currentSubscription.stripe_subscription_id && newPlan.stripePriceId) {
      const subscription = await stripe.subscriptions.retrieve(
        currentSubscription.stripe_subscription_id,
      )
      await stripe.subscriptions.update(currentSubscription.stripe_subscription_id, {
        items: [
          {
            id: subscription.items.data[0].id,
            price: newPlan.stripePriceId,
          },
        ],
        proration_behavior: 'create_prorations',
      })
    }

    // Update database
    const { data, error } = await supabase
      .from('user_subscriptions')
      .update({
        tier: newTier,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .select()
      .single()

    if (error) throw error

    // Log transaction
    await supabase.from('subscription_transactions').insert({
      user_id: userId,
      subscription_id: data.id,
      type: 'upgrade',
      from_tier: currentSubscription.tier,
      to_tier: newTier,
      amount_paid: newPlan.price,
      airpoints_spent: 0,
      payment_method: currentSubscription.payment_method,
      stripe_charge_id: null,
    })

    return { success: true, subscription: data }
  } catch (err) {
    console.error('[v0] Error upgrading subscription:', err)
    return { success: false, error: err instanceof Error ? err.message : 'Upgrade failed' }
  }
}

export async function downgradeSubscription(
  userId: string,
  newTier: SubscriptionTier,
  supabase: ReturnType<typeof createClient>,
) {
  try {
    const currentSubscription = await getSubscriptionStatus(userId, supabase)
    if (!currentSubscription) {
      return { success: false, error: 'No subscription found' }
    }

    // Cancel Stripe subscription if downgrading to free
    if (newTier === 'free' && currentSubscription.stripe_subscription_id) {
      await stripe.subscriptions.del(currentSubscription.stripe_subscription_id)
    } else if (newTier === 'pro' && currentSubscription.stripe_subscription_id) {
      const newPlan = SUBSCRIPTION_PLANS['pro']
      if (newPlan.stripePriceId) {
        const subscription = await stripe.subscriptions.retrieve(
          currentSubscription.stripe_subscription_id,
        )
        await stripe.subscriptions.update(currentSubscription.stripe_subscription_id, {
          items: [
            {
              id: subscription.items.data[0].id,
              price: newPlan.stripePriceId,
            },
          ],
          proration_behavior: 'create_prorations',
        })
      }
    }

    // Update database
    const { data, error } = await supabase
      .from('user_subscriptions')
      .update({
        tier: newTier,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .select()
      .single()

    if (error) throw error

    // Log transaction
    await supabase.from('subscription_transactions').insert({
      user_id: userId,
      subscription_id: data.id,
      type: 'downgrade',
      from_tier: currentSubscription.tier,
      to_tier: newTier,
      amount_paid: 0,
      airpoints_spent: 0,
      payment_method: currentSubscription.payment_method,
      stripe_charge_id: null,
    })

    return { success: true, subscription: data }
  } catch (err) {
    console.error('[v0] Error downgrading subscription:', err)
    return { success: false, error: err instanceof Error ? err.message : 'Downgrade failed' }
  }
}

export async function cancelSubscription(
  userId: string,
  supabase: ReturnType<typeof createClient>,
) {
  try {
    const currentSubscription = await getSubscriptionStatus(userId, supabase)
    if (!currentSubscription) {
      return { success: false, error: 'No subscription found' }
    }

    // Cancel Stripe subscription
    if (currentSubscription.stripe_subscription_id) {
      await stripe.subscriptions.del(currentSubscription.stripe_subscription_id)
    }

    // Update database
    const { data, error } = await supabase
      .from('user_subscriptions')
      .update({
        tier: 'free',
        status: 'canceled',
        canceled_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .select()
      .single()

    if (error) throw error

    // Log transaction
    await supabase.from('subscription_transactions').insert({
      user_id: userId,
      subscription_id: data.id,
      type: 'refund',
      from_tier: currentSubscription.tier,
      to_tier: 'free',
      amount_paid: 0,
      airpoints_spent: 0,
      payment_method: currentSubscription.payment_method,
      stripe_charge_id: null,
    })

    return { success: true, subscription: data }
  } catch (err) {
    console.error('[v0] Error canceling subscription:', err)
    return { success: false, error: err instanceof Error ? err.message : 'Cancellation failed' }
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

export function getMultiplier(tier: SubscriptionTier): number {
  return SUBSCRIPTION_PLANS[tier].multiplier
}

export async function applyMultiplier(
  userId: string,
  basePoints: number,
  supabase: ReturnType<typeof createClient>,
): Promise<number> {
  try {
    const subscription = await getSubscriptionStatus(userId, supabase)
    const tier = subscription?.tier || 'free'
    const multiplier = getMultiplier(tier as SubscriptionTier)
    return Math.floor(basePoints * multiplier)
  } catch (err) {
    console.error('[v0] Error applying multiplier:', err)
    return basePoints
  }
}

export function getTierFeatures(tier: SubscriptionTier): string[] {
  return SUBSCRIPTION_PLANS[tier].features
}

export async function validateStripeWebhook(
  body: string,
  signature: string,
): Promise<any | null> {
  try {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SIGNING_SECRET || ''
    const event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
    return event
  } catch (err) {
    console.error('[v0] Webhook validation error:', err)
    return null
  }
}
