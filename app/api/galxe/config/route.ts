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

    // Get Galxe configuration
    const { data: config, error: configError } = await supabaseAdmin
      .from('airpoints_galxe_config')
      .select('id, admin_id, space_id, space_name, webhook_endpoint, verified_at, created_at, updated_at')
      .eq('admin_id', user.id)
      .single()

    if (configError && configError.code !== 'PGRST116') {
      console.error('[v0] Error fetching Galxe config:', configError)
      return NextResponse.json({ error: 'Failed to fetch configuration' }, { status: 500 })
    }

    return NextResponse.json({ config: config || null, success: true })
  } catch (err) {
    console.error('[v0] Galxe config GET error:', err)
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
    const { apiToken, spaceId, spaceName, webhookSecret } = body

    if (!apiToken || !spaceId || !spaceName) {
      return NextResponse.json(
        { error: 'Missing required fields: apiToken, spaceId, spaceName' },
        { status: 400 }
      )
    }

    // Generate webhook secret if not provided
    const secret = webhookSecret || require('crypto').randomBytes(32).toString('hex')
    const webhookEndpoint = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/galxe/webhook`

    // Upsert Galxe configuration
    const { data: config, error: upsertError } = await supabaseAdmin
      .from('airpoints_galxe_config')
      .upsert({
        admin_id: user.id,
        api_token: apiToken,
        space_id: spaceId,
        space_name: spaceName,
        webhook_secret: secret,
        webhook_endpoint: webhookEndpoint,
        updated_at: new Date(),
      }, {
        onConflict: 'admin_id',
      })
      .select()
      .single()

    if (upsertError) {
      console.error('[v0] Error saving Galxe config:', upsertError)
      return NextResponse.json({ error: 'Failed to save configuration' }, { status: 500 })
    }

    console.log('[v0] Galxe config saved for admin:', user.id)
    return NextResponse.json({
      success: true,
      config: {
        id: config.id,
        spaceId: config.space_id,
        spaceName: config.space_name,
        webhookEndpoint: config.webhook_endpoint,
        webhookSecret: secret,
      },
    })
  } catch (err) {
    console.error('[v0] Galxe config POST error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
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

    // Delete Galxe configuration
    const { error: deleteError } = await supabaseAdmin
      .from('airpoints_galxe_config')
      .delete()
      .eq('admin_id', user.id)

    if (deleteError) {
      console.error('[v0] Error deleting Galxe config:', deleteError)
      return NextResponse.json({ error: 'Failed to delete configuration' }, { status: 500 })
    }

    console.log('[v0] Galxe config deleted for admin:', user.id)
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[v0] Galxe config DELETE error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
