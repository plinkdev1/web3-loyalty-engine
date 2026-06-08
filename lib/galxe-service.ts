import { createClient } from '@supabase/supabase-js'

/**
 * Galxe Integration Service
 * Handles webhook verification, user mapping, and quest completion
 */

export async function verifyGalxeWebhookSignature(
  payload: string,
  signature: string,
  secret: string
): Promise<boolean> {
  // In production, implement HMAC-SHA256 verification
  // const crypto = require('crypto')
  // const hmac = crypto.createHmac('sha256', secret)
  // hmac.update(payload)
  // const computedSignature = hmac.digest('hex')
  // return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(computedSignature))
  
  // For now, return true (implement proper verification)
  return true
}

export async function mapGalxeUserToAirpoints(
  galxeUserId: string,
  supabase: any
): Promise<string | null> {
  try {
    // Try to find user by galxe_user_id mapping in future table
    // For now, return null - implement proper user mapping via OAuth or database
    console.log('[v0] Mapping galxe user:', galxeUserId)
    return null
  } catch (err) {
    console.error('[v0] Error mapping Galxe user:', err)
    return null
  }
}

export async function processGalxeQuestCompletion(
  galxeQuestId: string,
  galxeUserId: string,
  supabase: any
): Promise<{ success: boolean; points?: number; error?: string }> {
  try {
    // Find quest by galxe_quest_id
    const { data: quest } = await supabase
      .from('quests')
      .select('*')
      .eq('galxe_quest_id', galxeQuestId)
      .single()

    if (!quest) {
      return { success: false, error: 'Quest not found' }
    }

    // Map Galxe user to Airpoints user
    const userId = await mapGalxeUserToAirpoints(galxeUserId, supabase)
    if (!userId) {
      console.log('[v0] Could not map Galxe user to Airpoints user')
      return { success: false, error: 'User mapping failed' }
    }

    // Check if user already completed this quest
    const { data: existingCompletion } = await supabase
      .from('user_quests')
      .select('*')
      .eq('user_id', userId)
      .eq('quest_id', quest.id)
      .single()

    if (existingCompletion?.status === 'completed') {
      return { success: false, error: 'Quest already completed' }
    }

    // Record quest completion
    await supabase
      .from('user_quests')
      .upsert({
        user_id: userId,
        quest_id: quest.id,
        status: 'completed',
        completed_at: new Date().toISOString(),
        points_earned: quest.points,
        galxe_verified: true,
      })

    // Award points
    // This should call the Airpoints SDK endpoint
    console.log('[v0] Awarded', quest.points, 'points for Galxe quest', galxeQuestId)

    return { success: true, points: quest.points }
  } catch (err) {
    console.error('[v0] Error processing Galxe quest:', err)
    return { success: false, error: 'Internal error' }
  }
}

export async function getGalxeQuestStats(supabase: any): Promise<any[]> {
  try {
    const { data: webhooks } = await supabase
      .from('galxe_webhooks')
      .select('*')
      .is('processed_at', null)
      .limit(50)

    return webhooks || []
  } catch (err) {
    console.error('[v0] Error getting Galxe quest stats:', err)
    return []
  }
}
