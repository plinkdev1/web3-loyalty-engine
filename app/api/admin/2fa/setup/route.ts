import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import * as speakeasy from 'speakeasy'
import * as QRCode from 'qrcode'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export async function POST(req: NextRequest) {
  try {
    const { userId, email } = await req.json()

    if (!userId || !email) {
      return NextResponse.json(
        { error: 'Missing userId or email' },
        { status: 400 },
      )
    }

    // Generate secret
    const secret = speakeasy.generateSecret({
      name: `Airpoints (${email})`,
      issuer: 'Airpoints',
      length: 32,
    })

    if (!secret.otpauth_url) {
      throw new Error('Failed to generate secret')
    }

    // Generate QR code
    const qrCode = await QRCode.toDataURL(secret.otpauth_url)

    // Generate backup codes
    const backupCodes = Array.from({ length: 10 }, () =>
      `${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
    )

    return NextResponse.json({
      secret: secret.base32,
      qrCode,
      backupCodes,
    })
  } catch (error) {
    console.error('2FA setup error:', error)
    return NextResponse.json(
      { error: 'Failed to generate 2FA setup' },
      { status: 500 },
    )
  }
}
