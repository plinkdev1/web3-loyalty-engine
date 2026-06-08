/**
 * @airpoints/sdk - TypeScript Type Definitions
 * Core types and interfaces for Airpoints SDK
 */

export interface AirpointsConfig {
  masterUrl: string
  masterApiKey: string
  supabaseUrl?: string
  supabaseAnonKey?: string
  projectName: string
}

export interface Balance {
  balance: number
  tier: 'free' | 'pro' | 'pro_plus'
  multiplier: number
  lifetimeEarned: number
  updatedAt: string
}

export interface Transaction {
  id: string
  walletAddress: string
  type: 'earn' | 'redeem'
  actionType: string
  amount: number
  originalAmount?: number
  multiplier?: number
  description: string
  sourceApp: string
  status: 'pending' | 'completed' | 'failed'
  createdAt: string
  updatedAt: string
}

export interface TransactionResponse {
  success: boolean
  message: string
  newBalance: number
  transaction?: Transaction
  error?: string
}

export interface UserRole {
  role: 'user' | 'moderator' | 'admin'
  canEarn: boolean
  canRedeem: boolean
  isAdmin: boolean
}

export interface HistoryResponse {
  transactions: Transaction[]
  total: number
  limit: number
  offset: number
}

export interface AirpointsError extends Error {
  code: string
  status: number
  originalError?: unknown
}

export type BalanceCallback = (balance: Balance) => void
export type ErrorCallback = (error: AirpointsError) => void

/**
 * Optional wallet_address parameter support
 * Allows:
 * - No wallet_address: Use authenticated user's wallet
 * - wallet_address provided: Use specified wallet (admin/owner only)
 */
export interface WalletAddressContext {
  walletAddress?: string
}
