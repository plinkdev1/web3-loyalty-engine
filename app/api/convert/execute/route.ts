import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '')
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Parse request body
    const { airpoints_amount, token_id, wallet_address } = await request.json()

    if (!airpoints_amount || !token_id) {
      return NextResponse.json(
        { error: 'airpoints_amount and token_id are required' },
        { status: 400 }
      )
    }

    // Validate inputs
    if (airpoints_amount < 100) {
      return NextResponse.json(
        { error: 'Minimum conversion amount is 100 Airpoints' },
        { status: 400 }
      )
    }

    // Get token config
    const { data: tokenConfig, error: tokenError } = await supabase
      .from('tokens_config')
      .select('*')
      .eq('id', token_id)
      .eq('is_active', true)
      .single()

    if (tokenError || !tokenConfig) {
      return NextResponse.json({ error: 'Token not found or inactive' }, { status: 404 })
    }

    // Check max amount
    if (airpoints_amount > tokenConfig.max_conversion_amount) {
      return NextResponse.json(
        { error: `Exceeds maximum conversion amount of ${tokenConfig.max_conversion_amount} Airpoints` },
        { status: 400 }
      )
    }

    // Get user's tier and balance
    const { data: subscription, error: subError } = await supabase
      .from('user_subscriptions')
      .select('tier')
      .eq('user_id', user.id)
      .single()

    if (subError || !subscription) {
      return NextResponse.json({ error: 'User subscription not found' }, { status: 404 })
    }

    const { data: balance, error: balanceError } = await supabase
      .from('airpoints_balances')
      .select('balance')
      .eq('user_id', user.id)
      .single()

    if (balanceError || !balance) {
      return NextResponse.json({ error: 'Balance not found' }, { status: 404 })
    }

    // Get fee percentage
    const { data: feeConfig, error: feeError } = await supabase
      .from('conversion_fees_config')
      .select('fee_percentage')
      .eq('tier_name', subscription.tier)
      .eq('token_id', token_id)
      .single()

    if (feeError && feeError.code !== 'PGRST116') {
      console.error('[v0] Fee config error:', feeError)
    }

    const feePercentage = feeConfig?.fee_percentage || 0
    const feeAmount = Math.floor(airpoints_amount * feePercentage / 100)
    const totalCost = airpoints_amount + feeAmount
    const tokenAmount = airpoints_amount * tokenConfig.conversion_rate

    // Validate sufficient balance
    if (balance.balance < totalCost) {
      return NextResponse.json(
        { error: 'Insufficient Airpoints balance for this conversion' },
        { status: 400 }
      )
    }

    // Generate mock transaction digest
    const txDigest = `mock_digest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    // Call database function to execute conversion
    const { data: conversionResult, error: conversionError } = await supabase.rpc(
      'execute_conversion',
      {
        p_user_id: user.id,
        p_token_id: token_id,
        p_airpoints_amount: airpoints_amount,
        p_wallet_address: wallet_address || 'default_wallet',
      }
    )

    if (conversionError) {
      console.error('[v0] Conversion execution error:', conversionError)
      return NextResponse.json(
        { error: conversionError.message || 'Conversion failed' },
        { status: 400 }
      )
    }

    if (!conversionResult || conversionResult.length === 0) {
      return NextResponse.json(
        { error: 'Conversion did not return a result' },
        { status: 500 }
      )
    }

    const result = conversionResult[0]

    console.log('[v0] Conversion executed successfully:', {
      user_id: user.id,
      conversion_id: result.conversion_id,
      airpoints_amount,
      token_amount: result.token_amount,
      fee_charged: result.fee_charged,
    })

    return NextResponse.json({
      conversion_id: result.conversion_id,
      status: result.status,
      tx_digest: result.tx_digest,
      airpoints_spent: airpoints_amount,
      token_amount: parseFloat(result.token_amount),
      fee_charged: result.fee_charged,
      token_name: tokenConfig.token_name,
      token_symbol: tokenConfig.symbol,
      user_tier: subscription.tier,
      completed_at: new Date().toISOString(),
      wallet_address: wallet_address || 'not_provided',
    })
  } catch (error) {
    console.error('[v0] Conversion execution error:', error)
    return NextResponse.json(
      { error: 'Failed to execute conversion' },
      { status: 500 }
    )
  }
}
