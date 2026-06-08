import { NextRequest, NextResponse } from 'next/server'
import { logAudit, getIpAddress, getUserAgent } from '@/lib/audit-logging'
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limiting'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const {
      user_id,
      wallet_address,
      action,
      resource_type,
      resource_id,
      status,
      details,
    } = body

    const identifier = user_id || wallet_address || getIpAddress(req.headers) || 'unknown'

    // Check rate limit for audit actions
    const rateLimit = await checkRateLimit(identifier, 'audit_log', RATE_LIMITS.API_GENERAL)

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many requests' },
        { status: 429 },
      )
    }

    // Log the audit event
    await logAudit({
      user_id,
      wallet_address,
      action,
      resource_type,
      resource_id,
      status: status || 'success',
      details,
      ip_address: getIpAddress(req.headers),
      user_agent: getUserAgent(req.headers),
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Audit logging error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    )
  }
}
