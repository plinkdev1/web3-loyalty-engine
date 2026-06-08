import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// Initialize Supabase client with service role for bypassing RLS
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

interface EarnRequest {
  user_id: string
  points: number
  action_type: string
  external_reference?: string
  metadata?: Record<string, any>
}

export async function POST(request: NextRequest) {
  const startTime = Date.now()
  let partnerId: string | null = null
  let requestBody: EarnRequest | null = null

  try {
    // 1. Extract and validate Bearer token
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      await logApiRequest(null, '/api/loyalty/earn', 'POST', null, 401, Date.now() - startTime, 'Missing or invalid authorization header')
      return NextResponse.json(
        { success: false, error: 'Missing or invalid authorization header' },
        { status: 401 }
      )
    }

    const partnerKey = authHeader.substring(7) // Remove 'Bearer '

    // 2. Validate partner and get partner details
    const { data: partner, error: partnerError } = await supabase
      .from('loyalty_partners')
      .select('id, partner_name, rate_limit_per_minute, is_active')
      .eq('partner_key', partnerKey)
      .single()

    if (partnerError || !partner) {
      await logApiRequest(null, '/api/loyalty/earn', 'POST', null, 401, Date.now() - startTime, 'Invalid partner key')
      return NextResponse.json(
        { success: false, error: 'Invalid partner key' },
        { status: 401 }
      )
    }

    if (!partner.is_active) {
      await logApiRequest(partner.id, '/api/loyalty/earn', 'POST', null, 403, Date.now() - startTime, 'Partner account is inactive')
      return NextResponse.json(
        { success: false, error: 'Partner account is inactive' },
        { status: 403 }
      )
    }

    partnerId = partner.id

    // 3. Check rate limit
    const { data: rateLimitCheck } = await supabase.rpc('check_rate_limit', {
      p_partner_id: partnerId,
      p_limit: partner.rate_limit_per_minute
    })

    if (!rateLimitCheck) {
      const resetTime = Math.floor(Date.now() / 60000) * 60 + 60 // Next minute
      await logApiRequest(partnerId, '/api/loyalty/earn', 'POST', null, 429, Date.now() - startTime, 'Rate limit exceeded')
      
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

    // 4. Parse and validate request body
    requestBody = await request.json()

    if (!requestBody.user_id || !requestBody.points || !requestBody.action_type) {
      await logApiRequest(partnerId, '/api/loyalty/earn', 'POST', request.headers.get('x-forwarded-for'), 400, Date.now() - startTime, 'Missing required fields')
      return NextResponse.json(
        { success: false, error: 'Missing required fields: user_id, points, action_type' },
        { status: 400 }
      )
    }

    // Validate points range
    if (requestBody.points <= 0 || requestBody.points > 1000000) {
      await logApiRequest(partnerId, '/api/loyalty/earn', 'POST', request.headers.get('x-forwarded-for'), 400, Date.now() - startTime, 'Points out of range')
      return NextResponse.json(
        { success: false, error: 'Points must be between 1 and 1,000,000' },
        { status: 400 }
      )
    }

    // Validate user_id format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidRegex.test(requestBody.user_id)) {
      await logApiRequest(partnerId, '/api/loyalty/earn', 'POST', request.headers.get('x-forwarded-for'), 400, Date.now() - startTime, 'Invalid user_id format')
      return NextResponse.json(
        { success: false, error: 'Invalid user_id format' },
        { status: 400 }
      )
    }

    // 5. Process earn transaction using database function
    const { data: result, error: earnError } = await supabase.rpc('process_loyalty_earn', {
      p_user_id: requestBody.user_id,
      p_partner_id: partnerId,
      p_points: requestBody.points,
      p_action_type: requestBody.action_type,
      p_external_reference: requestBody.external_reference || null,
      p_metadata: requestBody.metadata || {}
    })

    if (earnError || !result || result.length === 0) {
      await logApiRequest(partnerId, '/api/loyalty/earn', 'POST', request.headers.get('x-forwarded-for'), 500, Date.now() - startTime, earnError?.message || 'Failed to process transaction')
      return NextResponse.json(
        { success: false, error: earnError?.message || 'Failed to process transaction' },
        { status: 500 }
      )
    }

    const transaction = result[0]

    if (!transaction.success) {
      await logApiRequest(partnerId, '/api/loyalty/earn', 'POST', request.headers.get('x-forwarded-for'), 400, Date.now() - startTime, transaction.error_message)
      return NextResponse.json(
        { success: false, error: transaction.error_message },
        { status: 400 }
      )
    }

    // 6. Success response
    const responseTime = Date.now() - startTime
    await logApiRequest(partnerId, '/api/loyalty/earn', 'POST', request.headers.get('x-forwarded-for'), 200, responseTime, null)

    return NextResponse.json({
      success: true,
      transaction_id: transaction.transaction_id,
      new_balance: transaction.new_balance,
      points_awarded: requestBody.points,
      timestamp: new Date().toISOString()
    })

  } catch (error: any) {
    console.error('[v0] Loyalty earn error:', error)
    await logApiRequest(partnerId, '/api/loyalty/earn', 'POST', request.headers.get('x-forwarded-for'), 500, Date.now() - startTime, error.message)
    
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Helper function to log API requests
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

// GET method not allowed
export async function GET() {
  return NextResponse.json(
    { error: 'Method not allowed' },
    { status: 405 }
  )
}
