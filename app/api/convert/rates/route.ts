import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    // Get all active tokens with their rates and fee structures
    const { data: tokens, error: tokensError } = await supabase
      .from('tokens_config')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true })

    if (tokensError) {
      console.error('[v0] Tokens fetch error:', tokensError)
      return NextResponse.json(
        { error: 'Failed to fetch conversion rates' },
        { status: 500 }
      )
    }

    // Get fee structure for all tiers
    const { data: fees, error: feesError } = await supabase
      .from('conversion_fees_config')
      .select('*')
      .order('tier_name', { ascending: true })

    if (feesError) {
      console.error('[v0] Fees fetch error:', feesError)
    }

    // Build response with rates and fees
    const tokenRates = tokens?.map(token => ({
      id: token.id,
      token_name: token.token_name,
      symbol: token.symbol,
      display_name: token.display_name,
      network: token.network,
      conversion_rate: token.conversion_rate,
      min_conversion_amount: token.min_conversion_amount,
      max_conversion_amount: token.max_conversion_amount,
      tier_fees: {
        bronze: fees?.find(f => f.tier_name === 'Bronze' && f.token_id === token.id)?.fee_percentage || 3,
        silver: fees?.find(f => f.tier_name === 'Silver' && f.token_id === token.id)?.fee_percentage || 2,
        gold: fees?.find(f => f.tier_name === 'Gold' && f.token_id === token.id)?.fee_percentage || 1,
        platinum: fees?.find(f => f.tier_name === 'Platinum' && f.token_id === token.id)?.fee_percentage || 0,
      },
    })) || []

    return NextResponse.json({
      tokens: tokenRates,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('[v0] Conversion rates error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch conversion rates' },
      { status: 500 }
    )
  }
}
