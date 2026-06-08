import { createClient } from '@supabase/supabase-js'
import * as speakeasy from 'speakeasy'
import * as QRCode from 'qrcode'

// Create Supabase admin client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export interface TwoFASetup {
  secret: string
  qrCode: string
  backupCodes: string[]
}

/**
 * Generate 2FA setup for user (TOTP)
 */
export async function generateTwoFASetup(
  userId: string,
  email: string,
): Promise<TwoFASetup> {
  try {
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
    const backupCodes = generateBackupCodes(10)

    return {
      secret: secret.base32,
      qrCode,
      backupCodes,
    }
  } catch (error) {
    console.error('Error generating 2FA setup:', error)
    throw error
  }
}

/**
 * Verify 2FA token
 */
export function verifyTwoFAToken(secret: string, token: string): boolean {
  try {
    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 2, // Allow 2 time windows (30 seconds before/after)
    })

    return verified
  } catch (error) {
    console.error('Error verifying 2FA token:', error)
    return false
  }
}

/**
 * Enable 2FA for user
 */
export async function enableTwoFA(
  userId: string,
  secret: string,
  backupCodes: string[],
  verificationToken: string,
) {
  try {
    // Verify the token first
    if (!verifyTwoFAToken(secret, verificationToken)) {
      throw new Error('Invalid verification token')
    }

    // Hash backup codes (in production, use bcrypt)
    const hashedBackupCodes = backupCodes.map((code) => hashBackupCode(code))

    // Update user profile with 2FA enabled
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

    return { success: true }
  } catch (error) {
    console.error('Error enabling 2FA:', error)
    throw error
  }
}

/**
 * Disable 2FA for user
 */
export async function disableTwoFA(userId: string) {
  try {
    const { error } = await supabase
      .from('admin_profiles')
      .update({
        two_fa_enabled: false,
        two_fa_secret: null,
        two_fa_backup_codes: null,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)

    if (error) {
      throw error
    }

    return { success: true }
  } catch (error) {
    console.error('Error disabling 2FA:', error)
    throw error
  }
}

/**
 * Verify 2FA during login
 */
export async function verifyLoginToken(
  userId: string,
  token: string,
): Promise<boolean> {
  try {
    // Get user's 2FA secret
    const { data, error } = await supabase
      .from('admin_profiles')
      .select('two_fa_secret, two_fa_backup_codes')
      .eq('user_id', userId)
      .single()

    if (error || !data?.two_fa_secret) {
      console.error('Failed to fetch 2FA data:', error)
      return false
    }

    // Try TOTP token
    if (verifyTwoFAToken(data.two_fa_secret, token)) {
      return true
    }

    // Try backup code
    if (data.two_fa_backup_codes && Array.isArray(data.two_fa_backup_codes)) {
      for (let i = 0; i < data.two_fa_backup_codes.length; i++) {
        if (compareBackupCode(token, data.two_fa_backup_codes[i])) {
          // Remove used backup code
          const updatedCodes = data.two_fa_backup_codes.filter(
            (_, index) => index !== i,
          )
          await supabase
            .from('admin_profiles')
            .update({ two_fa_backup_codes: updatedCodes })
            .eq('user_id', userId)

          return true
        }
      }
    }

    return false
  } catch (error) {
    console.error('Error verifying login token:', error)
    return false
  }
}

/**
 * Generate backup codes
 */
function generateBackupCodes(count: number): string[] {
  const codes: string[] = []
  for (let i = 0; i < count; i++) {
    const code = Math.random()
      .toString(36)
      .substring(2, 10)
      .toUpperCase()
    codes.push(`${code.substring(0, 4)}-${code.substring(4)}`)
  }
  return codes
}

/**
 * Hash backup code (simple implementation - use bcrypt in production)
 */
function hashBackupCode(code: string): string {
  // In production, use bcrypt: await bcrypt.hash(code, 10)
  // For now, simple hash
  return Buffer.from(code).toString('base64')
}

/**
 * Compare backup code (simple implementation - use bcrypt in production)
 */
function compareBackupCode(code: string, hashedCode: string): boolean {
  // In production, use bcrypt: await bcrypt.compare(code, hashedCode)
  return Buffer.from(code).toString('base64') === hashedCode
}

/**
 * Check if user has 2FA enabled
 */
export async function isTwoFAEnabled(userId: string): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('admin_profiles')
      .select('two_fa_enabled')
      .eq('user_id', userId)
      .single()

    if (error) {
      console.error('Error checking 2FA status:', error)
      return false
    }

    return data?.two_fa_enabled || false
  } catch (error) {
    console.error('Error checking 2FA status:', error)
    return false
  }
}
