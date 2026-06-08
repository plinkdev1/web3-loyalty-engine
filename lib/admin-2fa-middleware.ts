import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase-client'

export async function checkAdmin2FARequirement(req: NextRequest, userEmail: string | undefined) {
  if (!userEmail) {
    return {
      requires2FA: false,
      verified: false,
    }
  }

  try {
    // Check if user is admin
    const { data: adminRole, error: roleError } = await supabase
      .from('airpoints_roles')
      .select('role')
      .eq('role', 'admin')
      .eq('auth_type', 'email')
      .single()

    if (roleError || !adminRole) {
      return {
        requires2FA: false,
        verified: false,
      }
    }

    // Check if 2FA is enabled for this admin
    const { data: twoFAConfig, error: configError } = await supabase
      .from('admin_2fa_config')
      .select('enabled, verified_at')
      .eq('email', userEmail)
      .single()

    if (configError && configError.code !== 'PGRST116') {
      console.error('[v0] 2FA config check error:', configError)
      return {
        requires2FA: false,
        verified: false,
      }
    }

    // If no 2FA config exists yet, require setup
    if (!twoFAConfig) {
      return {
        requires2FA: true,
        requiresSetup: true,
        verified: false,
      }
    }

    return {
      requires2FA: twoFAConfig.enabled,
      verified: !!twoFAConfig.verified_at,
      setupComplete: true,
    }
  } catch (error) {
    console.error('[v0] 2FA requirement check failed:', error)
    return {
      requires2FA: false,
      verified: false,
    }
  }
}

export async function verify2FAToken(userEmail: string, token: string): Promise<boolean> {
  try {
    const { data: session } = await supabase.auth.getSession()

    if (!session?.user) {
      return false
    }

    // Get stored TOTP secret
    const { data: twoFAData, error: fetchError } = await supabase
      .from('admin_2fa_config')
      .select('totp_secret')
      .eq('email', userEmail)
      .single()

    if (fetchError || !twoFAData) {
      console.error('[v0] 2FA data not found:', fetchError)
      return false
    }

    // Import speakeasy for TOTP verification (already in dependencies)
    const speakeasy = await import('speakeasy')

    const isValidToken = speakeasy.totp.verify({
      secret: twoFAData.totp_secret,
      encoding: 'base32',
      token,
      window: 1, // Allow ±1 time window
    })

    if (isValidToken) {
      // Log successful 2FA verification
      await supabase
        .from('audit_logs')
        .insert([
          {
            user_id: session.user.id,
            action: '2FA_VERIFIED',
            status: 'success',
            details: { method: 'totp' },
            ip_address: 'system',
            user_agent: 'api',
          },
        ])
        .catch((err) => console.error('[v0] Audit log error:', err))
    }

    return !!isValidToken
  } catch (error) {
    console.error('[v0] 2FA verification failed:', error)
    return false
  }
}

export const enforce2FAForAdmins = async (userEmail: string | undefined) => {
  if (!userEmail) return { allowed: false, reason: 'No email provided' }

  const twoFACheck = await checkAdmin2FARequirement(
    new NextRequest('http://localhost'),
    userEmail,
  )

  if (twoFACheck.requires2FA && !twoFACheck.verified) {
    if (twoFACheck.requiresSetup) {
      return {
        allowed: false,
        reason: '2FA setup required',
        requiresSetup: true,
      }
    }

    return {
      allowed: false,
      reason: '2FA verification required',
      requires2FAVerification: true,
    }
  }

  return { allowed: true }
}
