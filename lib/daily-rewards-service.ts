import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || '',
)

export async function checkAndAwardDailyReward(userId: string) {
  try {
    const today = new Date().toISOString().split('T')[0]

    // Get user's daily streak record
    const { data: dailyRecord, error: fetchError } = await supabase
      .from('daily_streaks')
      .select('*')
      .eq('user_id', userId)
      .single()

    if (fetchError && fetchError.code !== 'PGRST116') {
      throw fetchError
    }

    // Initialize if first time
    if (!dailyRecord) {
      const { error: insertError } = await supabase
        .from('daily_streaks')
        .insert({
          user_id: userId,
          current_streak: 1,
          longest_streak: 1,
          last_login_date: today,
          last_reward_claimed_at: new Date().toISOString(),
          total_daily_rewards_claimed: 1,
        })

      if (insertError) throw insertError

      return {
        success: true,
        current_streak: 1,
        longest_streak: 1,
        points_awarded: 10,
        is_first_claim: true,
      }
    }

    const lastLoginDate = dailyRecord.last_login_date
    const lastLogin = new Date(lastLoginDate).toISOString().split('T')[0]

    let newStreak = dailyRecord.current_streak || 0
    let longestStreak = dailyRecord.longest_streak || 0
    let isNewDay = false

    // Check if it's a new day
    if (lastLogin !== today) {
      isNewDay = true
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const yesterdayStr = yesterday.toISOString().split('T')[0]

      // Streak continues if claimed yesterday
      if (lastLogin === yesterdayStr) {
        newStreak += 1
      } else {
        // Reset streak if day was missed
        newStreak = 1
      }

      // Update longest streak
      if (newStreak > longestStreak) {
        longestStreak = newStreak
      }

      // Update daily streak record
      const { error: updateError } = await supabase
        .from('daily_streaks')
        .update({
          current_streak: newStreak,
          longest_streak: longestStreak,
          last_login_date: today,
          last_reward_claimed_at: new Date().toISOString(),
          total_daily_rewards_claimed: (dailyRecord.total_daily_rewards_claimed || 0) + 1,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)

      if (updateError) throw updateError

      return {
        success: true,
        current_streak: newStreak,
        longest_streak: longestStreak,
        points_awarded: 10,
        is_first_claim: false,
        is_new_day: true,
      }
    } else {
      // Already claimed today
      return {
        success: false,
        error: 'Already claimed daily reward today',
        current_streak: newStreak,
        longest_streak: longestStreak,
      }
    }
  } catch (error) {
    console.error('[v0] Daily reward check error:', error)
    throw error
  }
}
