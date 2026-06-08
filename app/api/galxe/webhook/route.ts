import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'

export async function POST(request: NextRequest) {
  try {
    const body = await request.text()
    const signature = request.headers.get('x-galxe-signature')

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

    // Get Galxe config to verify signature
    const { data: configs } = await supabaseAdmin
      .from('airpoints_galxe_config')
      .select('webhook_secret, space_id')
      .limit(1)

    if (!configs || configs.length === 0) {
      console.warn('[v0] Galxe config not found')
      return NextResponse.json({ error: 'Configuration not found' }, { status: 404 })
    }

    const secret = configs[0].webhook_secret

    // Verify signature if provided
    if (signature) {
      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(body)
        .digest('hex')

      if (signature !== expectedSignature) {
        console.warn('[v0] Invalid Galxe webhook signature')
        return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
      }
    }

    // Parse payload
    const payload = JSON.parse(body)
    const { galxe_quest_id, galxe_user_id, event_type, event_data, user_email } = payload

    if (!galxe_quest_id || !event_type) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    console.log('[v0] Galxe webhook received:', { event_type, galxe_quest_id, galxe_user_id })

    // Log webhook event
    const { data: webhookLog } = await supabaseAdmin
      .from('galxe_webhook_logs')
      .insert({
        event_type,
        galxe_quest_id,
        status: 'received',
        response: payload,
      })
      .select()
      .single()

    // Find quest by galxe_quest_id
    const { data: quest, error: questError } = await supabaseAdmin
      .from('quests')
      .select('id, points, project_id, title')
      .eq('galxe_quest_id', galxe_quest_id)
      .single()

    if (questError || !quest) {
      console.log('[v0] Quest not found for galxe_quest_id:', galxe_quest_id)
      if (webhookLog) {
        await supabaseAdmin
          .from('galxe_webhook_logs')
          .update({ status: 'quest_not_found' })
          .eq('id', webhookLog.id)
      }
      return NextResponse.json({ success: true, message: 'Quest not configured' })
    }

    // Find user - try email first, then create mapping if needed
    let user_id: string | null = null

    if (user_email) {
      try {
        const { data: { users } } = await supabaseAdmin.auth.admin.listUsers()
        const user = users.find(u => u.email === user_email)
        user_id = user?.id || null
      } catch (err) {
        console.error('[v0] Error finding user by email:', err)
      }
    }

    if (!user_id) {
      console.log('[v0] Could not find user for Galxe event:', galxe_user_id)
      if (webhookLog) {
        await supabaseAdmin
          .from('galxe_webhook_logs')
          .update({ status: 'user_not_found' })
          .eq('id', webhookLog.id)
      }
      return NextResponse.json({ success: true, message: 'User not found' })
    }

    // Handle quest_completed event
    if (event_type === 'quest_completed') {
      // Check if already completed
      const { data: userQuest } = await supabaseAdmin
        .from('user_quests')
        .select('id, status')
        .eq('user_id', user_id)
        .eq('quest_id', quest.id)
        .single()

      if (userQuest?.status === 'completed') {
        console.log('[v0] Quest already completed by user:', user_id)
        if (webhookLog) {
          await supabaseAdmin
            .from('galxe_webhook_logs')
            .update({ status: 'already_completed', user_id, quest_id: quest.id })
            .eq('id', webhookLog.id)
        }
        return NextResponse.json({ success: true, message: 'Quest already completed' })
      }

      // Mark quest as completed
      const { error: markError } = await supabaseAdmin
        .from('user_quests')
        .upsert({
          user_id,
          quest_id: quest.id,
          status: 'completed',
          completed_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id,quest_id',
        })

      if (markError) {
        console.error('[v0] Error marking quest completed:', markError)
        throw markError
      }

      // Get user subscription multiplier
      let multiplier = 1.0
      try {
        const { data: subData } = await supabaseAdmin
          .from('user_subscriptions')
          .select('tier')
          .eq('user_id', user_id)
          .single()

        if (subData?.tier === 'pro') multiplier = 1.5
        if (subData?.tier === 'pro_plus') multiplier = 2.0
      } catch (err) {
        console.log('[v0] Using default multiplier for Galxe quest')
      }

      const basePoints = quest.points
      const awardedPoints = Math.floor(basePoints * multiplier)

      // Create transaction
      const { error: txError } = await supabaseAdmin
        .from('airpoints_transactions')
        .insert({
          user_id,
          type: 'quest_completion',
          amount: awardedPoints,
          reference_id: quest.id,
          description: `Galxe quest: ${quest.title}`,
        })

      if (txError) throw txError

      // Update balance
      const { data: balance } = await supabaseAdmin
        .from('airpoints_balances')
        .select('balance')
        .eq('user_id', user_id)
        .single()

      const currentBalance = balance?.balance || 0
      const { error: balanceError } = await supabaseAdmin
        .from('airpoints_balances')
        .upsert({
          user_id,
          balance: currentBalance + awardedPoints,
          updated_at: new Date(),
        }, {
          onConflict: 'user_id',
        })

      if (balanceError) throw balanceError

      // Update webhook log
      if (webhookLog) {
        await supabaseAdmin
          .from('galxe_webhook_logs')
          .update({ status: 'completed', user_id, quest_id: quest.id })
          .eq('id', webhookLog.id)
      }

      console.log('[v0] Galxe quest completed: awarded', awardedPoints, 'pts to user', user_id)
    }

    return NextResponse.json({
      success: true,
      message: 'Webhook processed',
      quest_id: quest.id,
      user_id,
    })
  } catch (err) {
    console.error('[v0] Galxe webhook error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

