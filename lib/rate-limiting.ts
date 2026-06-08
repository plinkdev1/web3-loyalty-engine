import { createClient } from '@supabase/supabase-js'

// Create Supabase admin client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export interface RateLimitConfig {
  maxRequests: number
  windowMs: number // milliseconds
}

// Default rate limit configs
export const RATE_LIMITS = {
  LOGIN: { maxRequests: 10, windowMs: 15 * 60 * 1000 }, // 10 attempts per 15 minutes
  WALLET_AUTH: { maxRequests: 30, windowMs: 60 * 60 * 1000 }, // 30 attempts per hour
  API_GENERAL: { maxRequests: 100, windowMs: 60 * 1000 }, // 100 requests per minute
  ADMIN_ACTION: { maxRequests: 50, windowMs: 60 * 60 * 1000 }, // 50 actions per hour
}

/**
 * Check if request is rate limited
 * Returns { allowed: boolean, remaining: number, resetTime: number }
 */
export async function checkRateLimit(
  identifier: string, // user_id, wallet_address, or IP address
  action: string,
  config: RateLimitConfig,
) {
  try {
    const key = `rate_limit:${action}:${identifier}`
    const now = Date.now()
    const windowStart = now - config.windowMs

    // Try to get existing rate limit record
    const { data: existing } = await supabase
      .from('rate_limits')
      .select('*')
      .eq('key', key)
      .single()

    if (!existing) {
      // First request in this window
      await supabase.from('rate_limits').insert({
        key,
        count: 1,
        reset_at: new Date(now + config.windowMs).toISOString(),
      })

      return {
        allowed: true,
        remaining: config.maxRequests - 1,
        resetTime: now + config.windowMs,
      }
    }

    // Check if window has expired
    if (new Date(existing.reset_at).getTime() < now) {
      // Window expired, reset counter
      await supabase
        .from('rate_limits')
        .update({
          count: 1,
          reset_at: new Date(now + config.windowMs).toISOString(),
        })
        .eq('key', key)

      return {
        allowed: true,
        remaining: config.maxRequests - 1,
        resetTime: now + config.windowMs,
      }
    }

    // Check if limit exceeded
    const isAllowed = existing.count < config.maxRequests
    const newCount = existing.count + 1

    if (isAllowed) {
      // Increment counter
      await supabase
        .from('rate_limits')
        .update({ count: newCount })
        .eq('key', key)
    }

    return {
      allowed: isAllowed,
      remaining: Math.max(0, config.maxRequests - newCount),
      resetTime: new Date(existing.reset_at).getTime(),
    }
  } catch (error) {
    console.error('Rate limit check error:', error)
    // Allow if error (fail open)
    return {
      allowed: true,
      remaining: config.maxRequests,
      resetTime: Date.now() + config.windowMs,
    }
  }
}

/**
 * Reset rate limit for an identifier
 */
export async function resetRateLimit(identifier: string, action: string) {
  try {
    const key = `rate_limit:${action}:${identifier}`
    await supabase.from('rate_limits').delete().eq('key', key)
  } catch (error) {
    console.error('Failed to reset rate limit:', error)
  }
}

/**
 * Clear expired rate limit records (cleanup)
 */
export async function clearExpiredRateLimits() {
  try {
    await supabase
      .from('rate_limits')
      .delete()
      .lt('reset_at', new Date().toISOString())
  } catch (error) {
    console.error('Failed to clear expired rate limits:', error)
  }
}
