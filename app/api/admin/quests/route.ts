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

    // Check if user is admin
    const { data: role } = await supabaseAdmin
      .from('airpoints_roles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (role?.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get('project_id')

    // Build query
    let query = supabaseAdmin.from('quests').select('*')
    
    if (projectId) {
      query = query.eq('project_id', projectId)
    }

    const { data: quests, error: questsError } = await query.order('created_at', { ascending: false })

    if (questsError) {
      console.error('[v0] Error fetching quests:', questsError)
      return NextResponse.json({ error: 'Failed to fetch quests' }, { status: 500 })
    }

    return NextResponse.json({ quests: quests || [], success: true })
  } catch (err) {
    console.error('[v0] Admin quests GET error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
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

    // Check if user is admin
    const { data: role } = await supabaseAdmin
      .from('airpoints_roles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (role?.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const body = await request.json()
    const { projectId, title, description, points, requiredAction, actionParam, status } = body

    // Validation
    if (!projectId || !title || points === undefined || !requiredAction) {
      return NextResponse.json(
        { error: 'Missing required fields: projectId, title, points, requiredAction' },
        { status: 400 }
      )
    }

    if (typeof points !== 'number' || points < 1 || points > 10000) {
      return NextResponse.json(
        { error: 'Points must be between 1 and 10000' },
        { status: 400 }
      )
    }

    const validActions = ['task_completion', 'referral', 'survey', 'galxe_quest', 'custom']
    if (!validActions.includes(requiredAction)) {
      return NextResponse.json(
        { error: `Invalid required_action. Must be one of: ${validActions.join(', ')}` },
        { status: 400 }
      )
    }

    // Create quest
    const { data: newQuest, error: createError } = await supabaseAdmin
      .from('quests')
      .insert({
        project_id: projectId,
        title: title.trim(),
        description: description ? description.trim() : null,
        points,
        required_action: requiredAction,
        action_param: actionParam || {},
        status: status || 'active',
      })
      .select()
      .single()

    if (createError) {
      console.error('[v0] Error creating quest:', createError)
      return NextResponse.json({ error: 'Failed to create quest' }, { status: 500 })
    }

    console.log('[v0] Quest created:', newQuest.id)
    return NextResponse.json({ success: true, quest: newQuest })
  } catch (err) {
    console.error('[v0] Admin quests POST error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
