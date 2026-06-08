'use client'

/**
 * Airpoints Master - Supabase Client & Configuration
 * 
 * This client provides methods to interact with Airpoints Master Edge Functions
 * and database queries using real Supabase backend.
 * 
 * Environment Variables:
 * - NEXT_PUBLIC_SUPABASE_URL: Supabase project URL (e.g., https://project.supabase.co)
 * - NEXT_PUBLIC_SUPABASE_ANON_KEY: Supabase anonymous/public API key
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

// Validate environment variables
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn('[AirpointsMaster] Missing Supabase environment variables. Using fallback.')
}

export interface AirpointsBalance {
  wallet_address: string
  balance: number
  tier: string
  last_earned: string
  lifetime_earned: number
}

export interface AirpointsTransaction {
  id: string
  wallet_address: string
  action_type: 'earn' | 'redeem' | 'transfer' | 'admin' | 'refund'
  amount: number
  reason?: string
  source_app?: string
  balance_before: number
  balance_after: number
  created_at: string
}

export interface SlaveBalance {
  app_name: string
  balance: number
  tier: string
  last_earned_date: string
}

export interface DashboardSummary {
  total_users: number
  total_balance: number
  total_lifetime_earned: number
  average_balance: number
  tier_distribution: Record<string, number>
}

export interface AirpointsResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

class AirpointsMasterClient {
  private supabaseUrl: string
  private anonKey: string

  constructor(supabaseUrl: string = SUPABASE_URL, anonKey: string = SUPABASE_ANON_KEY) {
    this.supabaseUrl = supabaseUrl
    this.anonKey = anonKey
  }

  /**
   * Make authenticated request to Supabase Edge Function
   */
  private async request<T>(
    endpoint: string,
    method: 'GET' | 'POST' = 'POST',
    body?: Record<string, unknown>
  ): Promise<AirpointsResponse<T>> {
    try {
      // Construct Edge Function URL
      const url = `${this.supabaseUrl}/functions/v1${endpoint}`

      const options: RequestInit = {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.anonKey}`,
        },
      }

      if (body && method !== 'GET') {
        options.body = JSON.stringify(body)
      }

      console.log(`[AirpointsMaster] ${method} ${endpoint}`)

      const response = await fetch(url, options)

      // Handle HTTP errors
      if (!response.ok) {
        const errorText = await response.text()
        console.error(`[AirpointsMaster] Error ${response.status}:`, errorText)
        return {
          success: false,
          error: `HTTP ${response.status}: ${response.statusText}`,
          message: errorText,
        }
      }

      const data = await response.json()

      // Handle API response format
      if (data.success === false) {
        return {
          success: false,
          error: data.error || 'Operation failed',
          message: data.message,
        }
      }

      return {
        success: true,
        data: data.data || data,
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error occurred'
      console.error('[AirpointsMaster] Request failed:', errorMsg)
      return {
        success: false,
        error: errorMsg,
      }
    }
  }

  /**
   * Get balance and tier for a wallet address
   * Calls: POST /get-airpoints-balance
   */
  async getBalance(walletAddress: string): Promise<AirpointsResponse<AirpointsBalance>> {
    if (!walletAddress || !walletAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
      return {
        success: false,
        error: 'Invalid wallet address format',
      }
    }

    return this.request<AirpointsBalance>(
      '/get-airpoints-balance',
      'POST',
      { wallet_address: walletAddress }
    )
  }

  /**
   * Get transaction history for a wallet
   * Calls: POST /get-airpoints-history
   */
  async getHistory(
    walletAddress: string,
    limit: number = 20
  ): Promise<AirpointsResponse<AirpointsTransaction[]>> {
    if (!walletAddress || !walletAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
      return {
        success: false,
        error: 'Invalid wallet address format',
      }
    }

    return this.request<AirpointsTransaction[]>(
      '/get-airpoints-history',
      'POST',
      { wallet_address: walletAddress, limit }
    )
  }

  /**
   * Earn points for a wallet
   * Calls: POST /earn-airpoints
   */
  async earnPoints(
    walletAddress: string,
    amount: number,
    earnType: string = 'earn_subscription',
    sourceApp: string = 'admin',
    description: string = ''
  ): Promise<AirpointsResponse<{ new_balance: number; tier: string; transaction_id: string }>> {
    if (!walletAddress || !walletAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
      return {
        success: false,
        error: 'Invalid wallet address format',
      }
    }

    if (amount <= 0) {
      return {
        success: false,
        error: 'Amount must be greater than 0',
      }
    }

    return this.request<{ new_balance: number; tier: string; transaction_id: string }>(
      '/earn-airpoints',
      'POST',
      {
        wallet_address: walletAddress,
        amount,
        action_type: earnType,
        source_app: sourceApp,
        reason: description,
      }
    )
  }

  /**
   * Redeem points for a wallet
   * Calls: POST /redeem-airpoints
   */
  async redeemPoints(
    walletAddress: string,
    amount: number,
    reason: string = 'User redemption'
  ): Promise<AirpointsResponse<{ new_balance: number; tier: string; transaction_id: string }>> {
    if (!walletAddress || !walletAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
      return {
        success: false,
        error: 'Invalid wallet address format',
      }
    }

    if (amount <= 0) {
      return {
        success: false,
        error: 'Amount must be greater than 0',
      }
    }

    return this.request<{ new_balance: number; tier: string; transaction_id: string }>(
      '/redeem-airpoints',
      'POST',
      {
        wallet_address: walletAddress,
        amount,
        reason,
      }
    )
  }

  /**
   * Get per-app (slave) balances for a wallet
   * Calls: POST /get-slave-stats
   */
  async getSlaveStats(
    walletAddress: string
  ): Promise<AirpointsResponse<SlaveBalance[]>> {
    if (!walletAddress || !walletAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
      return {
        success: false,
        error: 'Invalid wallet address format',
      }
    }

    return this.request<SlaveBalance[]>(
      '/get-slave-stats',
      'POST',
      { wallet_address: walletAddress }
    )
  }

  /**
   * Get global dashboard summary stats
   * Calls: GET /get-dashboard-summary
   */
  async getDashboardSummary(): Promise<AirpointsResponse<DashboardSummary>> {
    return this.request<DashboardSummary>(
      '/get-dashboard-summary',
      'GET'
    )
  }

  /**
   * Admin: Reset user account (delete all data)
   * Calls: POST /admin-reset-user
   */
  async adminResetUser(walletAddress: string): Promise<AirpointsResponse<{ deleted: boolean }>> {
    if (!walletAddress || !walletAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
      return {
        success: false,
        error: 'Invalid wallet address format',
      }
    }

    return this.request<{ deleted: boolean }>(
      '/admin-reset-user',
      'POST',
      { wallet_address: walletAddress }
    )
  }

  /**
   * Admin: Bulk operation on multiple users
   * Calls: POST /admin-bulk-action
   */
  async adminBulkAction(
    action: 'earn' | 'redeem' | 'reset',
    amount?: number,
    filters?: Record<string, unknown>
  ): Promise<AirpointsResponse<{ affected_users: number; details: string }>> {
    if (!action) {
      return {
        success: false,
        error: 'Action is required',
      }
    }

    return this.request<{ affected_users: number; details: string }>(
      '/admin-bulk-action',
      'POST',
      {
        action,
        amount,
        filters,
      }
    )
  }
}

// Export singleton instance
export const airpointsMasterClient = new AirpointsMasterClient()

