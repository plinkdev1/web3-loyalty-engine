/**
 * @airpoints/sdk - Core AirpointsSDK Client
 * Main entry point for all Airpoints operations
 */

import { AirpointsConfig, Balance, Transaction, TransactionResponse, UserRole, HistoryResponse } from './types'
import { createError, handleApiError } from './errors'

export class AirpointsSDK {
  private masterUrl: string
  private masterApiKey: string
  private projectName: string
  private token: string | null = null

  constructor(config: AirpointsConfig) {
    if (!config.masterUrl) throw new Error('masterUrl is required')
    if (!config.masterApiKey) throw new Error('masterApiKey is required')
    if (!config.projectName) throw new Error('projectName is required')

    this.masterUrl = config.masterUrl.replace(/\/$/, '') // Remove trailing slash
    this.masterApiKey = config.masterApiKey
    this.projectName = config.projectName
  }

  /**
   * Set authentication token for API requests
   */
  setToken(token: string): void {
    this.token = token
  }

  /**
   * Get current authentication token
   */
  getToken(): string | null {
    return this.token
  }

  /**
   * Check if SDK is authenticated
   */
  isAuthenticated(): boolean {
    return this.token !== null
  }

  /**
   * Private method to make API calls to master server
   */
  private async apiCall<T>(
    method: 'GET' | 'POST',
    endpoint: string,
    body?: Record<string, any>,
    walletAddress?: string
  ): Promise<T> {
    if (!this.token) {
      throw createError('Not authenticated. Please set token first.', 'NOT_AUTHENTICATED', 401)
    }

    const url = new URL(endpoint, this.masterUrl).toString()
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.token}`,
      'X-API-Key': this.masterApiKey,
      'X-Project': this.projectName,
    }

    const options: RequestInit = {
      method,
      headers,
    }

    if (method === 'POST' && body) {
      options.body = JSON.stringify(body)
    }

    try {
      const response = await fetch(url, options)

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw handleApiError(response, data)
      }

      return await response.json()
    } catch (error) {
      if (error instanceof Error && 'status' in error && 'code' in error) {
        throw error // Re-throw AirpointsError
      }
      throw createError(
        error instanceof Error ? error.message : 'Network request failed',
        'NETWORK_ERROR',
        0,
        error
      )
    }
  }

  /**
   * Get wallet balance
   * @param walletAddress - Optional wallet address (if not provided, uses authenticated user's wallet)
   */
  async getBalance(walletAddress?: string): Promise<Balance> {
    const params = new URLSearchParams()
    if (walletAddress) {
      params.append('wallet_address', walletAddress)
    }

    const endpoint = `/api/airpoints/balance?${params.toString()}`
    return this.apiCall<Balance>('GET', endpoint, undefined, walletAddress)
  }

  /**
   * Earn Airpoints
   * @param amount - Points to earn
   * @param type - Type of earning (quest, referral, etc.)
   * @param description - Description of the action
   * @param sourceApp - Source application name (atlas, flipper, etc.)
   * @param walletAddress - Optional wallet address (if not provided, uses authenticated user's wallet)
   */
  async earnPoints(
    amount: number,
    type: string,
    description: string,
    sourceApp: string,
    walletAddress?: string
  ): Promise<TransactionResponse> {
    if (amount <= 0) {
      throw createError('Amount must be greater than 0', 'INVALID_AMOUNT', 400)
    }

    const body = {
      amount,
      type,
      description,
      source_app: sourceApp,
      ...(walletAddress && { wallet_address: walletAddress }),
    }

    return this.apiCall<TransactionResponse>('POST', '/api/airpoints/earn', body, walletAddress)
  }

  /**
   * Redeem Airpoints
   * @param amount - Points to redeem
   * @param reason - Reason for redemption
   * @param walletAddress - Optional wallet address (if not provided, uses authenticated user's wallet)
   */
  async redeemPoints(amount: number, reason: string, walletAddress?: string): Promise<TransactionResponse> {
    if (amount <= 0) {
      throw createError('Amount must be greater than 0', 'INVALID_AMOUNT', 400)
    }

    const body = {
      amount,
      reason,
      ...(walletAddress && { wallet_address: walletAddress }),
    }

    return this.apiCall<TransactionResponse>('POST', '/api/airpoints/redeem', body, walletAddress)
  }

  /**
   * Get transaction history
   * @param limit - Number of transactions to fetch (default: 50)
   * @param offset - Pagination offset (default: 0)
   * @param actionType - Filter by action type (earn, redeem)
   * @param walletAddress - Optional wallet address (if not provided, uses authenticated user's wallet)
   */
  async getHistory(
    limit: number = 50,
    offset: number = 0,
    actionType?: string,
    walletAddress?: string
  ): Promise<HistoryResponse> {
    const params = new URLSearchParams()
    params.append('limit', limit.toString())
    params.append('offset', offset.toString())
    if (actionType) params.append('action_type', actionType)
    if (walletAddress) params.append('wallet_address', walletAddress)

    const endpoint = `/api/airpoints/history?${params.toString()}`
    return this.apiCall<HistoryResponse>('GET', endpoint, undefined, walletAddress)
  }

  /**
   * Check user role and permissions
   * @param walletAddress - Optional wallet address (if not provided, uses authenticated user's wallet)
   */
  async checkRole(walletAddress?: string): Promise<UserRole> {
    const params = new URLSearchParams()
    if (walletAddress) {
      params.append('wallet_address', walletAddress)
    }

    const endpoint = `/api/airpoints/role?${params.toString()}`
    return this.apiCall<UserRole>('GET', endpoint, undefined, walletAddress)
  }
}

export default AirpointsSDK
