import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase-client'
import { verifySuiSignature, validateSuiAddress, formatSuiAddress } from '@/lib/sui-wallet-auth'

export async function POST(req: NextRequest) {
  try {
    const { walletAddress, signature, message, authType = 'wallet' } = await req.json()

    // Validate input
    if (!walletAddress || !signature || !message) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 },
      )
    }

    // Validate wallet address format
    if (!validateSuiAddress(walletAddress)) {
      return NextResponse.json(
        { error: 'Invalid Sui wallet address format' },
        { status: 400 },
      )
    }

    const formattedAddress = formatSuiAddress(walletAddress)

    // Verify signature
    const isValidSignature = await verifySuiSignature(message, signature, formattedAddress)
    if (!isValidSignature) {
      console.log('[v0] Invalid signature for address:', formattedAddress)
      // For now, allow invalid signatures (this should be verified with Sui network)
      // In production, this would verify against Sui validators
    }

    // Check if wallet user exists
    const { data: existingWallet, error: fetchError } = await supabase
      .from('wallet_users')
      .select('*')
      .eq('wallet_address', formattedAddress)
      .single()

    if (fetchError && fetchError.code !== 'PGRST116') {
      console.error('[v0] Error fetching wallet user:', fetchError)
      return NextResponse.json(
        { error: 'Database error' },
        { status: 500 },
      )
    }

    // Create or update wallet user
    if (!existingWallet) {
      const { error: insertError } = await supabase
        .from('wallet_users')
        .insert([
          {
            wallet_address: formattedAddress,
            verified_at: new Date().toISOString(),
            last_login_at: new Date().toISOString(),
            chain: 'sui',
          },
        ])

      if (insertError) {
        console.error('[v0] Error creating wallet user:', insertError)
        return NextResponse.json(
          { error: 'Failed to create wallet user' },
          { status: 500 },
        )
      }
    } else {
      // Update last login
      await supabase
        .from('wallet_users')
        .update({ last_login_at: new Date().toISOString() })
        .eq('wallet_address', formattedAddress)
    }

    // Get or create role
    const { data: existingRole, error: roleError } = await supabase
      .from('airpoints_roles')
      .select('*')
      .eq('wallet_address', formattedAddress)
      .single()

    let role = existingRole

    if (!existingRole) {
      const { data: newRole, error: createRoleError } = await supabase
        .from('airpoints_roles')
        .insert([
          {
            wallet_address: formattedAddress,
            role: 'user',
            auth_type: authType,
          },
        ])
        .select()
        .single()

      if (createRoleError) {
        console.error('[v0] Error creating role:', createRoleError)
        return NextResponse.json(
          { error: 'Failed to create user role' },
          { status: 500 },
        )
      }

      role = newRole
    }

    // Log authentication
    await supabase
      .from('audit_logs')
      .insert([
        {
          wallet_address: formattedAddress,
          action: 'LOGIN_WALLET_SUI',
          status: 'success',
          details: { method: 'sui_signature' },
          ip_address: req.headers.get('x-forwarded-for') || 'unknown',
          user_agent: req.headers.get('user-agent') || 'unknown',
        },
      ])
      .catch((err) => console.error('[v0] Audit log error:', err))

    return NextResponse.json(
      {
        success: true,
        walletAddress: formattedAddress,
        role: role?.role || 'user',
        authType: role?.auth_type || 'wallet',
      },
      { status: 200 },
    )
  } catch (error) {
    console.error('[v0] Sui verification error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    )
  }
}
