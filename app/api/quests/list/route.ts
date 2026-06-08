import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const supabase = createClient(supabaseUrl, supabaseAnonKey)

    // Get authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token)

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user_id = user.id

    // Get active quests
    const { data: quests } = await supabase
      .from('quests')
      .select('*')
      .eq('status', 'active')
      .order('created_at', { ascending: false })

    if (!quests) {
      return NextResponse.json({ quests: [] })
    }

    // Get user's quest progress
    const { data: userQuests } = await supabase
      .from('user_quests')
      .select('*')
      .eq('user_id', user_id)

    const userQuestMap = new Map(userQuests?.map(uq => [uq.quest_id, uq]) || [])

    // Combine data
    const enrichedQuests = quests.map(quest => ({
      ...quest,
      user_progress: userQuestMap.get(quest.id) || {
        status: 'not_started',
        progress_value: 0,
        completed_at: null,
      },
    }))

    return NextResponse.json({ quests: enrichedQuests })
  } catch (err) {
    console.error('[v0] Get quests error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
