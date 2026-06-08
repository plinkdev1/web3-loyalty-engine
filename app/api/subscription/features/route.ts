import { NextRequest, NextResponse } from 'next/server'
import { SUBSCRIPTION_PLANS } from '@/lib/subscription-service'

export async function GET(request: NextRequest) {
  try {
    // This endpoint is public - no auth required (cacheable)
    const features = Object.entries(SUBSCRIPTION_PLANS).map(([key, plan]) => ({
      tier: key,
      name: plan.name,
      price: plan.price,
      multiplier: plan.multiplier,
      pointsCost: plan.pointsCost,
      features: plan.features,
    }))

    // Set cache headers for 1 hour (features don't change often)
    const headers = {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    }

    console.log('[v0] Subscription features fetched')
    return NextResponse.json(features, { status: 200, headers })
  } catch (err) {
    console.error('[v0] Error fetching features:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
