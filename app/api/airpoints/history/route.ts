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
    const limit = Math.min(parseInt(request.nextUrl.searchParams.get('limit') || '50'), 100)
    const offset = parseInt(request.nextUrl.searchParams.get('offset') || '0')
    const actionType = request.nextUrl.searchParams.get('action_type') || undefined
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

    // Determine which wallet to query
    const walletToQuery = targetWallet || (await getWalletForUser(supabaseAdmin, authContext.userId))

    // Build query
    let query = supabaseAdmin
      .from('airpoints_transactions')
      .select('*', { count: 'exact' })
      .eq('wallet_address', walletToQuery)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (actionType) {
      query = query.eq('action_type', actionType)
    }

    const { data: transactions, count, error } = await query

    if (error) {
      throw error
    }

    return NextResponse.json({
      transactions: transactions || [],
      total: count || 0,
      limit,
      offset,
    })
  } catch (err) {
    console.error('[v0] Error fetching history:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
