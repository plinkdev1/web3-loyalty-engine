import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  const startTime = Date.now()
  let partnerId: string | null = null

  try {
    // 1. Authenticate
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Missing authorization header' }, { status: 401 })
    }

    const partnerKey = authHeader.substring(7)
    const { data: partner } = await supabase
      .from('loyalty_partners')
      .select('id, is_active, rate_limit_per_minute')
      .eq('partner_key', partnerKey)
      .single()

    if (!partner || !partner.is_active) {
      return NextResponse.json({ error: 'Invalid or inactive partner' }, { status: 401 })
    }

    partnerId = partner.id

    // 2. Rate limit
    const { data: rateLimitOk } = await supabase.rpc('check_rate_limit', {
      p_partner_id: partnerId,
      p_limit: partner.rate_limit_per_minute
    })

    if (!rateLimitOk) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 })
    }

    // 3. Get user_id from query
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('user_id')

    if (!userId) {
      await logApiRequest(partnerId, '/api/loyalty/balance', 'GET', null, 400, Date.now() - startTime, 'Missing user_id')
      return NextResponse.json({ error: 'Missing user_id parameter' }, { status: 400 })
    }

    // 4. Get balance and tier
    const { data: balance } = await supabase
      .from('user_balances')
      .select('balance')
      .eq('user_id', userId)
      .single()

    const { data: subscription } = await supabase
      .from('user_subscriptions')
      .select('tier')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    const tier = subscription?.tier || 'free'
    const multiplierMap: Record<string, number> = { free: 1.0, pro: 1.25, pro_plus: 1.5 }

    await logApiRequest(partnerId, '/api/loyalty/balance', 'GET', null, 200, Date.now() - startTime, null)

    return NextResponse.json({
      user_id: userId,
      balance: balance?.balance || 0,
      tier: tier,
      multiplier: multiplierMap[tier] || 1.0
    })

  } catch (error: any) {
    console.error('[v0] Balance check error:', error)
    await logApiRequest(partnerId, '/api/loyalty/balance', 'GET', null, 500, Date.now() - startTime, error.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

async function logApiRequest(
  partnerId: string | null,
  endpoint: string,
  method: string,
  requestIp: string | null,
  status: number,
  responseTimeMs: number,
  errorMessage: string | null
) {
  try {
    await supabase.from('loyalty_api_logs').insert({
      partner_id: partnerId,
      endpoint,
      request_method: method,
      request_ip: requestIp,
      response_status: status,
      response_time_ms: responseTimeMs,
      error_message: errorMessage
    })
  } catch (error) {
    console.error('[v0] Failed to log:', error)
  }
}
