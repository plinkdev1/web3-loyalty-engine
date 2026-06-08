import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const questId = params.id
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
    const { title, description, points, requiredAction, actionParam, status } = body

    // Validation
    if (!title || points === undefined || !requiredAction) {
      return NextResponse.json(
        { error: 'Missing required fields: title, points, requiredAction' },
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

    // Update quest
    const { data: updatedQuest, error: updateError } = await supabaseAdmin
      .from('quests')
      .update({
        title: title.trim(),
        description: description ? description.trim() : null,
        points,
        required_action: requiredAction,
        action_param: actionParam || {},
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', questId)
      .select()
      .single()

    if (updateError) {
      console.error('[v0] Error updating quest:', updateError)
      return NextResponse.json({ error: 'Failed to update quest' }, { status: 500 })
    }

    if (!updatedQuest) {
      return NextResponse.json({ error: 'Quest not found' }, { status: 404 })
    }

    console.log('[v0] Quest updated:', questId)
    return NextResponse.json({ success: true, quest: updatedQuest })
  } catch (err) {
    console.error('[v0] Admin quest PUT error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const questId = params.id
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

    // Get quest to verify it exists
    const { data: quest } = await supabaseAdmin
      .from('quests')
      .select('id, project_id')
      .eq('id', questId)
      .single()

    if (!quest) {
      return NextResponse.json({ error: 'Quest not found' }, { status: 404 })
    }

    // Delete the quest
    const { error: deleteError } = await supabaseAdmin
      .from('quests')
      .delete()
      .eq('id', questId)

    if (deleteError) {
      console.error('[v0] Error deleting quest:', deleteError)
      return NextResponse.json({ error: 'Failed to delete quest' }, { status: 500 })
    }

    console.log('[v0] Quest deleted:', questId)
    return NextResponse.json({ success: true, message: 'Quest deleted successfully' })
  } catch (err) {
    console.error('[v0] Admin quest DELETE error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
