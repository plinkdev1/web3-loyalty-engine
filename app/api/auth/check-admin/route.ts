import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

// Server-only admin email list from environment (not exposed to client)
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '').split(',').filter(Boolean)

export async function POST(request: NextRequest) {
  try {
    // Get session from request
    const { userId, email } = await request.json()

    if (!email || !userId) {
      return NextResponse.json({ error: 'Missing email or userId' }, { status: 400 })
    }

    // Check if email is in admin list (server-only verification)
    const isAdmin = ADMIN_EMAILS.some((adminEmail) => adminEmail.toLowerCase().trim() === email.toLowerCase())

    console.log(`[v0] Admin check for ${email}: ${isAdmin}`)

    if (isAdmin) {
      // Initialize server-side Supabase client
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
      )

      // Check if role exists in database
      const { data: existingRole } = await supabase
        .from('airpoints_roles')
        .select('id')
        .eq('user_id', userId)
        .single()

      if (!existingRole) {
        // Create admin role if it doesn't exist
        const { error: insertError } = await supabase
          .from('airpoints_roles')
          .insert([
            {
              user_id: userId,
              role: 'admin',
              auth_type: 'email',
            },
          ])

        if (insertError) {
          console.error('[v0] Error creating admin role:', insertError)
          return NextResponse.json(
            { role: 'user', auth_type: 'email', reason: 'Auto-role creation failed' },
            { status: 200 },
          )
        }
      }

      return NextResponse.json(
        {
          role: 'admin',
          auth_type: 'email',
          reason: 'Privileged email verified on server',
        },
        { status: 200 },
      )
    }

    // Not an admin, return user role
    return NextResponse.json(
      {
        role: 'user',
        auth_type: 'email',
        reason: 'Email not in admin list',
      },
      { status: 200 },
    )
  } catch (error) {
    console.error('[v0] Error in check-admin endpoint:', error)
    return NextResponse.json(
      { error: 'Internal server error', role: 'user' },
      { status: 500 },
    )
  }
}
