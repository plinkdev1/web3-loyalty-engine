import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { authorizeWalletAccess, extractAuthContext, getWalletForUser } from '../auth-utils'

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const targetWallet = request.nextUrl.searchParams.get('wallet_address') || undefined

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

    const supabaseAnon = createClient(supabaseUrl, supabaseAnonKey)
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

    // Extract auth context and verify authorization
    const authContext = await extractAuthContext(supabaseAdmin, supabaseAnon, token)
    const authCheck = await authorizeWalletAccess(supabaseAdmin, authContext, targetWallet)

    if (!authCheck.authorized) {
      return NextResponse.json({ error: authCheck.error || 'Unauthorized' }, { status: 403 })
    }

    // Determine which wallet's role to check
    const walletToQuery = targetWallet || (await getWalletForUser(supabaseAdmin, authContext.userId))

    // Get wallet owner's user ID
    const { data: walletMapping } = await supabaseAdmin
      .from('user_wallet_mappings')
      .select('user_id')
      .eq('wallet_address', walletToQuery)
      .single()

    if (!walletMapping) {
      return NextResponse.json({
        role: 'user',
        canEarn: true,
        canRedeem: true,
        isAdmin: false,
      })
    }

    // Get user's role
    const { data: roleData } = await supabaseAdmin
      .from('airpoints_roles')
      .select('role')
      .eq('user_id', walletMapping.user_id)
      .single()

    const role = roleData?.role || 'user'
    const isAdmin = role === 'admin'

    return NextResponse.json({
      role,
      canEarn: true,
      canRedeem: true,
      isAdmin,
    })
  } catch (err) {
    console.error('[v0] Error checking role:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
