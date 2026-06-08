import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function GET(req: NextRequest) {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data: brands, error } = await supabase
      .from('white_label_brands')
      .select('*')
      .eq('is_active', true)
      .order('display_name')

    if (error) throw error

    return NextResponse.json({ brands })

  } catch (error) {
    console.error('[v0] Error fetching brands:', error)
    return NextResponse.json(
      { error: 'Failed to fetch brands' },
      { status: 500 }
    )
  }
}
