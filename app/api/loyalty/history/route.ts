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

    // 3. Parse query params
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('user_id')
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100)
    const offset = parseInt(searchParams.get('offset') || '0')
    const type = searchParams.get('type') // 'earn' or 'spend'

    if (!userId) {
      await logApiRequest(partnerId, '/api/loyalty/history', 'GET', null, 400, Date.now() - startTime, 'Missing user_id')
      return NextResponse.json({ error: 'Missing user_id parameter' }, { status: 400 })
    }

    // 4. Query transactions
    let query = supabase
      .from('loyalty_transactions')
      .select(`
        id,
        transaction_type,
        points_amount,
        action_type,
        external_reference,
        created_at,
        loyalty_partners!inner(partner_name)
      `, { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (type && (type === 'earn' || type === 'spend')) {
      query = query.eq('transaction_type', type)
    }

    const { data: transactions, error: txError, count } = await query

    if (txError) {
      await logApiRequest(partnerId, '/api/loyalty/history', 'GET', null, 500, Date.now() - startTime, txError.message)
      return NextResponse.json({ error: 'Failed to fetch history' }, { status: 500 })
    }

    // 5. Format response
    const formattedTransactions = transactions?.map(tx => ({
      id: tx.id,
      type: tx.transaction_type,
      points: tx.points_amount,
      action_type: tx.action_type,
      partner_name: tx.loyalty_partners?.partner_name || 'Unknown',
      timestamp: tx.created_at,
      external_reference: tx.external_reference
    })) || []

    await logApiRequest(partnerId, '/api/loyalty/history', 'GET', null, 200, Date.now() - startTime, null)

    return NextResponse.json({
      transactions: formattedTransactions,
      total_count: count || 0,
      limit,
      offset
    })

  } catch (error: any) {
    console.error('[v0] History error:', error)
    await logApiRequest(partnerId, '/api/loyalty/history', 'GET', null, 500, Date.now() - startTime, error.message)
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
