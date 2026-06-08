// ============================================================================
// API Route: GET /api/referral/generate
// ============================================================================
// Generates a new referral code for the authenticated user
// Returns: { code, share_url, shareable_message }

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { generateReferralCode } from '@/lib/referral-service'

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const supabase = createClient(supabaseUrl, supabaseAnonKey)

    // Get authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token)

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Generate referral code
    const code = await generateReferralCode(user.id)

    if (!code) {
      return NextResponse.json(
        { error: 'Failed to generate referral code' },
        { status: 500 },
      )
    }

    // Build share URL
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://airpoints.app'
    const shareUrl = `${baseUrl}/signup?ref=${code.code}`

    return NextResponse.json(
      {
        code: code.code,
        share_url: shareUrl,
        shareable_message: `Join me on Airpoints! Use my referral code: ${code.code} and earn 100 Airpoints bonus`,
        created_at: code.created_at,
      },
      { status: 200 },
    )
  } catch (err) {
    console.error('[v0] Error generating referral code:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    )
  }
}
