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
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

    const supabaseAnon = createClient(supabaseUrl, supabaseAnonKey)
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

    // Get authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabaseAnon.auth.getUser(token)

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get('project_id')

    if (!projectId) {
      return NextResponse.json({ error: 'project_id required' }, { status: 400 })
    }

    // Get project quests (using admin client to bypass RLS)
    const { data: quests } = await supabaseAdmin
      .from('quests')
      .select('*')
      .eq('project_id', projectId)
      .eq('status', 'active')
      .order('created_at', { ascending: false })

    if (!quests) {
      return NextResponse.json({ quests: [] })
    }

    // Get user's quest progress for this project (using admin client)
    const { data: userQuests } = await supabaseAdmin
      .from('user_quests')
      .select('*')
      .eq('user_id', user.id)
      .in('quest_id', quests.map(q => q.id))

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
    console.error('[v0] Get project quests error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
