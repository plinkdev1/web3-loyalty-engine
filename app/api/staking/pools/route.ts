import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function GET(req: NextRequest) {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data: pools, error } = await supabase
      .from('airpoints_stake_pools')
      .select('*')
      .eq('is_active', true)
      .order('lock_duration_days')

    if (error) throw error

    return NextResponse.json({ pools })

  } catch (error) {
    console.error('[v0] Error fetching staking pools:', error)
    return NextResponse.json(
      { error: 'Failed to fetch pools' },
      { status: 500 }
    )
  }
}
