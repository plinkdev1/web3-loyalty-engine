import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { applyMultiplier } from '@/lib/subscription-service'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { base_points } = body

    if (typeof base_points !== 'number' || base_points < 0) {
      return NextResponse.json({ error: 'Invalid base_points', success: false }, { status: 400 })
    }

    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized', success: false }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const supabase = createClient(supabaseUrl, supabaseAnonKey)

    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized', success: false }, { status: 401 })
    }

    const multipliedPoints = await applyMultiplier(user.id, base_points, supabase)

    console.log(`[v0] Multiplier applied: user ${user.id}, ${base_points} -> ${multipliedPoints} points`)
    return NextResponse.json({
      success: true,
      basePoints: base_points,
      multipliedPoints,
    }, { status: 200 })
  } catch (err) {
    console.error('[v0] Error applying multiplier:', err)
    return NextResponse.json({ error: 'Internal server error', success: false }, { status: 500 })
  }
}
