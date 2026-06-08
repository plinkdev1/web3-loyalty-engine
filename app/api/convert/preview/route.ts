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
    const { airpoints_amount, token_id } = await request.json()

    if (!airpoints_amount || !token_id) {
      return NextResponse.json(
        { error: 'airpoints_amount and token_id are required' },
        { status: 400 }
      )
    }

    if (airpoints_amount < 100) {
      return NextResponse.json(
        { error: 'Minimum conversion amount is 100 Airpoints' },
        { status: 400 }
      )
    }

    // Get token config
    const { data: token, error: tokenError } = await supabase
      .from('tokens_config')
      .select('*')
      .eq('id', token_id)
      .eq('is_active', true)
      .single()

    if (tokenError || !token) {
      return NextResponse.json({ error: 'Token not found' }, { status: 404 })
    }

    if (airpoints_amount > token.max_conversion_amount) {
      return NextResponse.json(
        { error: `Maximum conversion amount is ${token.max_conversion_amount} Airpoints` },
        { status: 400 }
      )
    }

    // Get user's tier for fee calculation
    const { data: subscription, error: subError } = await supabase
      .from('user_subscriptions')
      .select('tier')
      .eq('user_id', user.id)
      .single()

    if (subError || !subscription) {
      return NextResponse.json(
        { error: 'User subscription not found' },
        { status: 404 }
      )
    }

    // Get fee percentage for user's tier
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
    const tokenAmount = airpoints_amount * token.conversion_rate

    // Get user's current balance
    const { data: balance, error: balanceError } = await supabase
      .from('airpoints_balances')
      .select('balance')
      .eq('user_id', user.id)
      .single()

    if (balanceError || !balance) {
      return NextResponse.json({ error: 'Balance not found' }, { status: 404 })
    }

    const hasEnough = balance.balance >= totalCost

    return NextResponse.json({
      airpoints_input: airpoints_amount,
      conversion_fee: feeAmount,
      fee_percentage: feePercentage,
      token_amount: parseFloat(tokenAmount.toFixed(8)),
      total_airpoints_cost: totalCost,
      exchange_rate: token.conversion_rate,
      user_tier: subscription.tier,
      token_name: token.token_name,
      token_symbol: token.symbol,
      available_balance: balance.balance,
      has_sufficient_balance: hasEnough,
      completion_time_seconds: 30,
      min_amount: token.min_conversion_amount,
      max_amount: token.max_conversion_amount,
    })
  } catch (error) {
    console.error('[v0] Conversion preview error:', error)
    return NextResponse.json(
      { error: 'Failed to preview conversion' },
      { status: 500 }
    )
  }
}
