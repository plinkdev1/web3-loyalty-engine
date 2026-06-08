import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

interface SpendRequest {
  user_id: string
  points: number
  action_type: string
  external_reference?: string
  metadata?: Record<string, any>
}

export async function POST(request: NextRequest) {
  const startTime = Date.now()
  let partnerId: string | null = null

  try {
    // 1. Authenticate partner
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      await logApiRequest(null, '/api/loyalty/spend', 'POST', null, 401, Date.now() - startTime, 'Missing authorization')
      return NextResponse.json({ success: false, error: 'Missing authorization header' }, { status: 401 })
    }

    const partnerKey = authHeader.substring(7)
    const { data: partner, error: partnerError } = await supabase
      .from('loyalty_partners')
      .select('id, partner_name, rate_limit_per_minute, is_active')
      .eq('partner_key', partnerKey)
      .single()

    if (partnerError || !partner || !partner.is_active) {
      await logApiRequest(null, '/api/loyalty/spend', 'POST', null, 401, Date.now() - startTime, 'Invalid or inactive partner')
      return NextResponse.json({ success: false, error: 'Invalid or inactive partner key' }, { status: 401 })
    }

    partnerId = partner.id

    // 2. Check rate limit
    const { data: rateLimitOk } = await supabase.rpc('check_rate_limit', {
      p_partner_id: partnerId,
      p_limit: partner.rate_limit_per_minute
    })

    if (!rateLimitOk) {
      const resetTime = Math.floor(Date.now() / 60000) * 60 + 60
      await logApiRequest(partnerId, '/api/loyalty/spend', 'POST', null, 429, Date.now() - startTime, 'Rate limit exceeded')
      return NextResponse.json(
        { success: false, error: 'Rate limit exceeded' },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': partner.rate_limit_per_minute.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': resetTime.toString()
          }
        }
      )
    }

    // 3. Validate request
    const body: SpendRequest = await request.json()
    if (!body.user_id || !body.points || !body.action_type) {
      await logApiRequest(partnerId, '/api/loyalty/spend', 'POST', null, 400, Date.now() - startTime, 'Missing required fields')
      return NextResponse.json({ success: false, error: 'Missing required fields' }, { status: 400 })
    }

    if (body.points <= 0 || body.points > 1000000) {
      await logApiRequest(partnerId, '/api/loyalty/spend', 'POST', null, 400, Date.now() - startTime, 'Points out of range')
      return NextResponse.json({ success: false, error: 'Points must be between 1 and 1,000,000' }, { status: 400 })
    }

    // 4. Process spend
    const { data: result, error: spendError } = await supabase.rpc('process_loyalty_spend', {
      p_user_id: body.user_id,
      p_partner_id: partnerId,
      p_points: body.points,
      p_action_type: body.action_type,
      p_external_reference: body.external_reference || null,
      p_metadata: body.metadata || {}
    })

    if (spendError || !result || result.length === 0) {
      await logApiRequest(partnerId, '/api/loyalty/spend', 'POST', null, 500, Date.now() - startTime, spendError?.message)
      return NextResponse.json({ success: false, error: spendError?.message || 'Failed to process' }, { status: 500 })
    }

    const transaction = result[0]
    if (!transaction.success) {
      await logApiRequest(partnerId, '/api/loyalty/spend', 'POST', null, 400, Date.now() - startTime, transaction.error_message)
      return NextResponse.json({ success: false, error: transaction.error_message }, { status: 400 })
    }

    // 5. Success
    await logApiRequest(partnerId, '/api/loyalty/spend', 'POST', null, 200, Date.now() - startTime, null)
    return NextResponse.json({
      success: true,
      transaction_id: transaction.transaction_id,
      new_balance: transaction.new_balance,
      points_deducted: body.points,
      timestamp: new Date().toISOString()
    })

  } catch (error: any) {
    console.error('[v0] Loyalty spend error:', error)
    await logApiRequest(partnerId, '/api/loyalty/spend', 'POST', null, 500, Date.now() - startTime, error.message)
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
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
    console.error('[v0] Failed to log API request:', error)
  }
}

export async function GET() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 })
}
