import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWalletSignature } from '@/lib/wallet-auth'

// Create Supabase admin client (backend only)
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export async function POST(req: NextRequest) {
  try {
    const { walletAddress, signature, message, authType } = await req.json()

    // Validate inputs
    if (!walletAddress || !signature || !message) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 },
      )
    }

    // Validate wallet address format
    if (!/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
      return NextResponse.json(
        { error: 'Invalid wallet address format' },
        { status: 400 },
      )
    }

    // Verify signature
    const isValid = verifyWalletSignature(message, signature, walletAddress)
    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid signature' },
        { status: 401 },
      )
    }

    // Check if wallet user exists
    const { data: existingWallet, error: fetchError } = await supabase
      .from('wallet_users')
      .select('*')
      .eq('wallet_address', walletAddress)
      .single()

    if (fetchError && fetchError.code !== 'PGRST116') {
      return NextResponse.json(
        { error: 'Database error' },
        { status: 500 },
      )
    }

    const isNewUser = !existingWallet

    // Create or update wallet user
    if (isNewUser) {
      const { error: createError } = await supabase
        .from('wallet_users')
        .insert({
          wallet_address: walletAddress,
          last_login_at: new Date().toISOString(),
          chain: 'ethereum',
        })

      if (createError) {
        return NextResponse.json(
          { error: 'Failed to create wallet user' },
          { status: 500 },
        )
      }

      // Create initial role for new user
      await supabase
        .from('airpoints_roles')
        .insert({
          wallet_address: walletAddress,
          role: 'user',
          auth_type: authType || 'wallet',
        })
        .single()
    } else {
      // Update last_login_at
      await supabase
        .from('wallet_users')
        .update({ last_login_at: new Date().toISOString() })
        .eq('wallet_address', walletAddress)
    }

    // Fetch user role
    const { data: roleData } = await supabase
      .from('airpoints_roles')
      .select('*')
      .eq('wallet_address', walletAddress)
      .single()

    return NextResponse.json({
      success: true,
      walletAddress,
      isNewUser,
      role: roleData?.role || 'user',
      authType: roleData?.auth_type || 'wallet',
    })
  } catch (error) {
    console.error('Wallet verification error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    )
  }
}
