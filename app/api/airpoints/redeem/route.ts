import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { authorizeWalletAccess, extractAuthContext, getWalletForUser } from '../auth-utils'

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const body = await request.json()
    const { amount, reason, wallet_address } = body

    // Validate input
    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 })
    }
    if (!reason) {
      return NextResponse.json({ error: 'Reason is required' }, { status: 400 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

    const supabaseAnon = createClient(supabaseUrl, supabaseAnonKey)
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

    // Extract auth context and verify authorization
    const authContext = await extractAuthContext(supabaseAdmin, supabaseAnon, token)
    const authCheck = await authorizeWalletAccess(supabaseAdmin, authContext, wallet_address)

    if (!authCheck.authorized) {
      return NextResponse.json({ error: authCheck.error || 'Unauthorized' }, { status: 403 })
    }

    // Determine which wallet to redeem from
    const targetWallet = wallet_address || (await getWalletForUser(supabaseAdmin, authContext.userId))

    // Get current balance
    const { data: balanceData } = await supabaseAdmin
      .from('airpoints_balances')
      .select('balance')
      .eq('wallet_address', targetWallet)
      .single()

    if (!balanceData) {
      return NextResponse.json({ error: 'Wallet not found' }, { status: 404 })
    }

    // Validate sufficient balance BEFORE creating transaction
    if (balanceData.balance < amount) {
      return NextResponse.json(
        { error: `Insufficient balance. Required: ${amount}, Available: ${balanceData.balance}` },
        { status: 400 }
      )
    }

    // Create transaction record (now safe to do after validation)
    const now = new Date().toISOString()
    const { data: transaction, error: txError } = await supabaseAdmin
      .from('airpoints_transactions')
      .insert({
        wallet_address: targetWallet,
        action_type: 'redeem',
        amount,
        reason,
        balance_before: balanceData.balance,
        balance_after: balanceData.balance - amount,
        created_at: now,
      })
      .select()
      .single()

    if (txError) {
      throw txError
    }

    // Update balance
    const newBalance = balanceData.balance - amount
    const { error: updateError } = await supabaseAdmin
      .from('airpoints_balances')
      .update({
        balance: newBalance,
        last_updated: now,
      })
      .eq('wallet_address', targetWallet)

    if (updateError) {
      throw updateError
    }

    return NextResponse.json({
      success: true,
      message: `Redeemed ${amount} points`,
      newBalance,
      transaction,
    })
  } catch (err) {
    console.error('[v0] Error redeeming points:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
