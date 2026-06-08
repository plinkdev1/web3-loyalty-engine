import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
)

async function isAdmin(userId: string) {
  const { data } = await supabase
    .from('airpoints_roles')
    .select('role')
    .eq('user_id', userId)
    .single()
  return data?.role === 'admin'
}

export async function GET(request: NextRequest) {
  try {
    const user = await supabase.auth.getUser()
    if (!user.data.user || !(await isAdmin(user.data.user.id))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { data, error } = await supabase
      .from('leaderboard_sponsors')
      .select('*')
      .order('display_position', { ascending: true })

    if (error) throw error
    return NextResponse.json({ sponsors: data || [] })
  } catch (error) {
    console.error('Sponsors error:', error)
    return NextResponse.json({ error: 'Failed to fetch sponsors' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await supabase.auth.getUser()
    if (!user.data.user || !(await isAdmin(user.data.user.id))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()

    const { data, error } = await supabase
      .from('leaderboard_sponsors')
      .insert(body)
      .select()
      .single()

    if (error) throw error
    return NextResponse.json(data)
  } catch (error) {
    console.error('Create sponsor error:', error)
    return NextResponse.json({ error: 'Failed to create sponsor' }, { status: 500 })
  }
}
