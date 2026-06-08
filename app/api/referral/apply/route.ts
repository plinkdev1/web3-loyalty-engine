// ============================================================================
// API Route: POST /api/referral/apply
// ============================================================================
// Applies a referral code during sign-up
// Input: { referral_code }
// Returns: { success, points_awarded, multiplied_points, multiplier, error }

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { applyReferralCode, validateReferralCode } from '@/lib/referral-service'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { referral_code } = body

    if (!referral_code) {
      return NextResponse.json(
        { error: 'Referral code required', success: false },
        { status: 400 },
      )
    }

    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized', success: false }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const supabase = createClient(supabaseUrl, supabaseAnonKey)

    // Get authenticated user (should be the new sign-up user)
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token)

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized', success: false },
        { status: 401 },
      )
    }

    // Apply referral code (referral-service handles all Airpoints integration)
    const result = await applyReferralCode(user.id, referral_code)

    if (!result.success) {
      return NextResponse.json(
        { error: result.error, success: false },
        { status: 400 },
      )
    }

    // Audit log
    console.log(
      `[v0] Referral applied: ${referral_code} -> user ${user.id}, points awarded: ${result.points_awarded}`
    )

    return NextResponse.json(
      {
        success: true,
        points_awarded: result.points_awarded,
        message: `Congratulations! You earned ${result.points_awarded} Airpoints from referral bonus`,
      },
      { status: 200 }
    )
  } catch (err) {
    console.error('[v0] Error applying referral code:', err)
    return NextResponse.json(
      { error: 'Internal server error', success: false },
      { status: 500 }
    )
  }
}

// ============================================================================
// GET endpoint: Validate referral code (for sign-up form)
// ============================================================================

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const code = searchParams.get('code')

    if (!code) {
      return NextResponse.json(
        { error: 'Code parameter required' },
        { status: 400 },
      )
    }

    // Validate code without applying it
    const result = await validateReferralCode(code)

    return NextResponse.json(result, { status: result.valid ? 200 : 400 })
  } catch (err) {
    console.error('[v0] Error validating referral code:', err)
    return NextResponse.json(
      { error: 'Internal server error', valid: false },
      { status: 500 },
    )
  }
}
