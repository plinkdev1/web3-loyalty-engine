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

    // Get all projects with quest counts (using admin client)
    const { data: projects } = await supabaseAdmin
      .from('airpoints_projects')
      .select('*')
      .order('created_at', { ascending: false })

    // Get quest counts for each project
    const projectsWithStats = await Promise.all(
      (projects || []).map(async (project) => {
        const { count: questCount } = await supabaseAdmin
          .from('quests')
          .select('*', { count: 'exact' })
          .eq('project_id', project.id)

        const { count: totalCompletions } = await supabaseAdmin
          .from('user_quests')
          .select('*', { count: 'exact' })
          .eq('status', 'completed')

        return {
          ...project,
          quest_count: questCount || 0,
          total_completions: totalCompletions || 0,
        }
      })
    )

    return NextResponse.json({ projects: projectsWithStats, success: true })
  } catch (err) {
    console.error('[v0] Admin get projects error:', err)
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
    const { name, type, description, config } = body

    if (!name || !type || !['internal', 'b2b', 'whitelabel'].includes(type)) {
      return NextResponse.json({ error: 'Missing or invalid required fields' }, { status: 400 })
    }

    // Create project (using admin client)
    const { data: newProject, error: createError } = await supabaseAdmin
      .from('airpoints_projects')
      .insert({
        name,
        type,
        description,
        config: config || {},
        owner_id: user.id,
        status: 'active',
      })
      .select()
      .single()

    if (createError) throw createError

    return NextResponse.json({ project: newProject, success: true })
  } catch (err) {
    console.error('[v0] Admin create project error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
