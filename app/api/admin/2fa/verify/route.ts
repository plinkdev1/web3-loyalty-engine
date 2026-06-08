import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import * as speakeasy from 'speakeasy'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export async function POST(req: NextRequest) {
  try {
    const { userId, token, secret, backupCodes } = await req.json()

    if (!userId || !token || !secret) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 },
      )
    }

    // Verify TOTP token
    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 2,
    })

    if (!verified) {
      return NextResponse.json(
        { error: 'Invalid verification code' },
        { status: 401 },
      )
    }

    // Hash backup codes (simple base64 for demo, use bcrypt in production)
    const hashedBackupCodes = backupCodes.map((code: string) =>
      Buffer.from(code).toString('base64'),
    )

    // Create admin_profiles entry if needed and enable 2FA
    const { data: existing } = await supabase
      .from('admin_profiles')
      .select('*')
      .eq('user_id', userId)
      .single()

    if (existing) {
      const { error } = await supabase
        .from('admin_profiles')
        .update({
          two_fa_enabled: true,
          two_fa_secret: secret,
          two_fa_backup_codes: hashedBackupCodes,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)

      if (error) {
        throw error
      }
    } else {
      const { error } = await supabase
        .from('admin_profiles')
        .insert({
          user_id: userId,
          two_fa_enabled: true,
          two_fa_secret: secret,
          two_fa_backup_codes: hashedBackupCodes,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })

      if (error && error.code !== '23505') {
        // 23505 = unique violation
        throw error
      }
    }

    // Log audit event
    await fetch(`${req.nextUrl.origin}/api/audit/log`, {
      method: 'POST',
      body: JSON.stringify({
        user_id: userId,
        action: '2FA_ENABLE',
        status: 'success',
      }),
    }).catch(() => {})

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('2FA verification error:', error)
    return NextResponse.json(
      { error: 'Verification failed' },
      { status: 500 },
    )
  }
}
