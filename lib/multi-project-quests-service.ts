import { createClient } from '@supabase/supabase-js'

export async function getProjects(userId: string, type?: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
  const supabase = createClient(supabaseUrl, supabaseKey)

  try {
    let query = supabase.from('airpoints_projects').select('*').eq('status', 'active')

    if (type) {
      query = query.eq('type', type)
    }

    const { data: projects } = await query.order('created_at', { ascending: false })

    return { success: true, projects: projects || [] }
  } catch (err) {
    console.error('[v0] Get projects error:', err)
    return { success: false, error: 'Failed to fetch projects', projects: [] }
  }
}

export async function getProjectQuests(projectId: string, userId: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
  const supabase = createClient(supabaseUrl, supabaseKey)

  try {
    // Get all quests for the project
    const { data: quests } = await supabase
      .from('quests')
      .select('*')
      .eq('project_id', projectId)
      .eq('status', 'active')
      .order('created_at', { ascending: false })

    if (!quests) return { success: true, quests: [] }

    // Get user's progress for each quest
    const { data: userQuests } = await supabase
      .from('user_quests')
      .select('*')
      .eq('user_id', userId)
      .in('quest_id', quests.map(q => q.id))

    const userQuestMap = new Map(userQuests?.map(uq => [uq.quest_id, uq]) || [])

    const enrichedQuests = quests.map(quest => ({
      ...quest,
      user_progress: userQuestMap.get(quest.id) || {
        status: 'not_started',
        progress_value: 0,
        completed_at: null,
      },
    }))

    return { success: true, quests: enrichedQuests }
  } catch (err) {
    console.error('[v0] Get project quests error:', err)
    return { success: false, error: 'Failed to fetch quests', quests: [] }
  }
}

export async function completeProjectQuest(questId: string, projectId: string, userId: string, multiplier: number = 1.0) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
  const supabase = createClient(supabaseUrl, supabaseKey)

  try {
    // Get quest details
    const { data: quest } = await supabase
      .from('quests')
      .select('*')
      .eq('id', questId)
      .eq('project_id', projectId)
      .single()

    if (!quest) {
      return { success: false, error: 'Quest not found' }
    }

    // Check if already completed
    const { data: userQuest } = await supabase
      .from('user_quests')
      .select('*')
      .eq('user_id', userId)
      .eq('quest_id', questId)
      .single()

    if (userQuest?.status === 'completed') {
      return { success: false, error: 'Quest already completed' }
    }

    // Mark quest as completed
    await supabase
      .from('user_quests')
      .upsert({
        user_id: userId,
        quest_id: questId,
        status: 'completed',
        completed_at: new Date().toISOString(),
        points_earned: quest.points,
      })

    const basePoints = quest.points
    const finalPoints = Math.floor(basePoints * multiplier)

    // Create Airpoints transaction with project context
    const projectName = await getProjectName(projectId)
    await supabase.from('airpoints_transactions').insert({
      user_id: userId,
      action_type: 'earn',
      source_app: `${projectName}_quest`,
      base_points: basePoints,
      multiplier_applied: multiplier,
      final_points: finalPoints,
      status: 'completed',
      description: `${projectName} - ${quest.title}`,
    })

    // Update balance
    const { data: balance } = await supabase
      .from('airpoints_balances')
      .select('balance, lifetime_earned')
      .eq('user_id', userId)
      .single()

    const newBalance = (balance?.balance || 0) + finalPoints
    const newLifetimeEarned = (balance?.lifetime_earned || 0) + finalPoints

    await supabase.from('airpoints_balances').upsert({
      user_id: userId,
      balance: newBalance,
      lifetime_earned: newLifetimeEarned,
      updated_at: new Date().toISOString(),
    })

    console.log(`[v0] Project quest completed: ${projectName}/${quest.title}, awarded ${finalPoints} pts`)

    return {
      success: true,
      points_awarded: finalPoints,
      quest: quest,
      message: `Completed "${quest.title}" and earned ${finalPoints} Airpoints!`,
    }
  } catch (err) {
    console.error('[v0] Complete project quest error:', err)
    return { success: false, error: 'Failed to complete quest' }
  }
}

export async function claimProjectDailyReward(userId: string, projectId: string, multiplier: number = 1.0) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
  const supabase = createClient(supabaseUrl, supabaseKey)

  try {
    const today = new Date().toISOString().split('T')[0]

    // Get streak
    const { data: streak } = await supabase
      .from('daily_streaks')
      .select('*')
      .eq('user_id', userId)
      .eq('project_id', projectId)
      .single()

    if (streak?.last_reward_claimed_at) {
      const lastClaimedDate = new Date(streak.last_reward_claimed_at).toISOString().split('T')[0]
      if (lastClaimedDate === today) {
        return { success: false, error: 'Already claimed today', current_streak: streak.current_streak }
      }
    }

    // Calculate new streak
    let newStreak = 1
    if (streak) {
      const lastLoginDate = new Date(streak.last_login_date)
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)

      if (lastLoginDate.toISOString().split('T')[0] === yesterday.toISOString().split('T')[0]) {
        newStreak = streak.current_streak + 1
      }
    }

    // Update streak
    await supabase.from('daily_streaks').upsert({
      user_id: userId,
      project_id: projectId,
      current_streak: newStreak,
      longest_streak: Math.max(newStreak, streak?.longest_streak || 0),
      last_login_date: today,
      last_reward_claimed_at: new Date().toISOString(),
      total_daily_rewards_claimed: (streak?.total_daily_rewards_claimed || 0) + 10,
    })

    const basePoints = 10
    const finalPoints = Math.floor(basePoints * multiplier)

    // Create transaction with project context
    const projectName = await getProjectName(projectId)
    await supabase.from('airpoints_transactions').insert({
      user_id: userId,
      action_type: 'earn',
      source_app: `${projectName}_daily`,
      base_points: basePoints,
      multiplier_applied: multiplier,
      final_points: finalPoints,
      status: 'completed',
      description: `${projectName} - Daily login reward (Day ${newStreak})`,
    })

    // Update balance
    const { data: balance } = await supabase
      .from('airpoints_balances')
      .select('balance, lifetime_earned')
      .eq('user_id', userId)
      .single()

    const newBalance = (balance?.balance || 0) + finalPoints
    const newLifetimeEarned = (balance?.lifetime_earned || 0) + finalPoints

    await supabase.from('airpoints_balances').upsert({
      user_id: userId,
      balance: newBalance,
      lifetime_earned: newLifetimeEarned,
      updated_at: new Date().toISOString(),
    })

    console.log(`[v0] Daily reward claimed in ${projectName}: ${finalPoints} pts, streak: ${newStreak}`)

    return {
      success: true,
      points_awarded: finalPoints,
      current_streak: newStreak,
      longest_streak: Math.max(newStreak, streak?.longest_streak || 0),
    }
  } catch (err) {
    console.error('[v0] Claim daily reward error:', err)
    return { success: false, error: 'Failed to claim reward' }
  }
}

async function getProjectName(projectId: string): Promise<string> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
  const supabase = createClient(supabaseUrl, supabaseKey)

  try {
    const { data } = await supabase
      .from('airpoints_projects')
      .select('name')
      .eq('id', projectId)
      .single()

    return data?.name || 'Unknown'
  } catch {
    return 'Unknown'
  }
}
