import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization')
    const token = authHeader?.replace('Bearer ', '')

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const brandId = searchParams.get('brand_id')

    if (brandId) {
      // Get specific brand balance
      const { data: balance } = await supabase
        .from('white_label_balances')
        .select(`
          *,
          white_label_brands (
            brand_name,
            display_name,
            icon_url,
            primary_color
          )
        `)
        .eq('user_id', user.id)
        .eq('brand_id', brandId)
        .single()

      return NextResponse.json({ balance })
    } else {
      // Get all brand balances
      const { data: balances } = await supabase
        .from('white_label_balances')
        .select(`
          *,
          white_label_brands (
            brand_name,
            display_name,
            icon_url,
            primary_color,
            is_convertible_to_airpoints
          )
        `)
        .eq('user_id', user.id)
        .order('balance', { ascending: false })

      return NextResponse.json({ balances })
    }

  } catch (error) {
    console.error('[v0] Error fetching balance:', error)
    return NextResponse.json(
      { error: 'Failed to fetch balance' },
      { status: 500 }
    )
  }
}
