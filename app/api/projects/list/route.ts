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

    // Get active projects (using admin client to bypass RLS)
    const { data: projects, error: projectsError } = await supabaseAdmin
      .from('airpoints_projects')
      .select('*')
      .eq('status', 'active')
      .order('created_at', { ascending: false })

    if (projectsError) {
      console.error('[v0] Projects query error:', projectsError)
      return NextResponse.json({ error: 'Failed to fetch projects' }, { status: 500 })
    }

    console.log('[v0] Projects fetched for user', user.id, ':', projects?.length)
    return NextResponse.json({ projects: projects || [] })
  } catch (err) {
    console.error('[v0] Get projects error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
