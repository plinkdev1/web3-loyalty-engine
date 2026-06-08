'use client'

import { useState, useCallback, useEffect } from 'react'
import {
  airpointsMasterClient,
  type AirpointsBalance,
  type AirpointsTransaction,
  type SlaveBalance,
} from '@/lib/airpoints-client'

export interface UseAirpointsMasterOptions {
  walletAddress?: string
  autoFetch?: boolean
}

export function useAirpointsMaster(options: UseAirpointsMasterOptions = {}) {
  const { walletAddress, autoFetch = false } = options

  const [balance, setBalance] = useState<AirpointsBalance | null>(null)
  const [history, setHistory] = useState<AirpointsTransaction[]>([])
  const [slaveBalances, setSlaveBalances] = useState<SlaveBalance[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /**
   * Fetch current balance for wallet from real backend
   */
  const fetchBalance = useCallback(
    async (wallet: string = walletAddress) => {
      if (!wallet) {
        setError('Wallet address is required')
        return null
      }

      setIsLoading(true)
      setError(null)

      try {
        const response = await airpointsMasterClient.getBalance(wallet)

        if (response.success && response.data) {
          setBalance(response.data)
          return response.data
        } else {
          const errorMsg = response.error || 'Failed to fetch balance'
          setError(errorMsg)
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error'
        setError(errorMsg)
        return null
      } finally {
        setIsLoading(false)
      }
    },
    [walletAddress]
  )

  /**
   * Fetch transaction history from real backend
   */
  const fetchHistory = useCallback(
    async (wallet: string = walletAddress, limit: number = 20) => {
      if (!wallet) {
        setError('Wallet address is required')
        return []
      }

      setIsLoading(true)
      setError(null)

      try {
        const response = await airpointsMasterClient.getHistory(wallet, limit)

        if (response.success && response.data) {
          setHistory(response.data)
          return response.data
        } else {
          const errorMsg = response.error || 'Failed to fetch history'
          setError(errorMsg)
          return []
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error'
        setError(errorMsg)
        return []
      } finally {
        setIsLoading(false)
      }
    },
    [walletAddress]
  )

  /**
   * Fetch per-app slave balances from real backend
   */
  const fetchSlaveBalances = useCallback(
    async (wallet: string = walletAddress) => {
      if (!wallet) {
        setError('Wallet address is required')
        return []
      }

      setIsLoading(true)
      setError(null)

      try {
        const response = await airpointsMasterClient.getSlaveStats(wallet)

        if (response.success && response.data) {
          setSlaveBalances(response.data)
          return response.data
        } else {
          const errorMsg = response.error || 'Failed to fetch slave stats'
          setError(errorMsg)
          return []
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error'
        setError(errorMsg)
        return []
      } finally {
        setIsLoading(false)
      }
    },
    [walletAddress]
  )

  /**
   * Earn points - real backend call
   */
  const earnPoints = useCallback(
    async (
      amount: number,
      earnType: string = 'earn_subscription',
      wallet: string = walletAddress,
      description: string = ''
    ) => {
      if (!wallet) {
        setError('Wallet address is required')
        return false
      }

      if (amount <= 0) {
        setError('Amount must be greater than 0')
        return false
      }

      setIsLoading(true)
      setError(null)

      try {
        const response = await airpointsMasterClient.earnPoints(
          wallet,
          amount,
          earnType,
          'dashboard',
          description
        )

        if (response.success) {
          // Refresh balance after successful earn
          await fetchBalance(wallet)
          return true
        } else {
          const errorMsg = response.error || 'Failed to earn points'
          setError(errorMsg)
          return false
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error'
        setError(errorMsg)
        return false
      } finally {
        setIsLoading(false)
      }
    },
    [walletAddress, fetchBalance]
  )

  /**
   * Redeem points - real backend call
   */
  const redeemPoints = useCallback(
    async (
      amount: number,
      wallet: string = walletAddress,
      reason: string = 'User redemption'
    ) => {
      if (!wallet) {
        setError('Wallet address is required')
        return false
      }

      if (amount <= 0) {
        setError('Amount must be greater than 0')
        return false
      }

      if (!balance || balance.balance < amount) {
        setError('Insufficient balance to redeem')
        return false
      }

      setIsLoading(true)
      setError(null)

      try {
        const response = await airpointsMasterClient.redeemPoints(wallet, amount, reason)

        if (response.success) {
          // Refresh balance after successful redeem
          await fetchBalance(wallet)
          return true
        } else {
          const errorMsg = response.error || 'Failed to redeem points'
          setError(errorMsg)
          return false
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error'
        setError(errorMsg)
        return false
      } finally {
        setIsLoading(false)
      }
    },
    [walletAddress, balance, fetchBalance]
  )

  /**
   * Admin: Reset user account
   */
  const adminResetUser = useCallback(
    async (wallet: string = walletAddress) => {
      if (!wallet) {
        setError('Wallet address is required')
        return false
      }

      setIsLoading(true)
      setError(null)

      try {
        const response = await airpointsMasterClient.adminResetUser(wallet)

        if (response.success) {
          // Clear local state after reset
          setBalance(null)
          setHistory([])
          setSlaveBalances([])
          return true
        } else {
          const errorMsg = response.error || 'Failed to reset user'
          setError(errorMsg)
          return false
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error'
        setError(errorMsg)
        return false
      } finally {
        setIsLoading(false)
      }
    },
    [walletAddress]
  )

  /**
   * Admin: Bulk action on multiple users
   */
  const adminBulkAction = useCallback(
    async (
      action: 'earn' | 'redeem' | 'reset',
      amount?: number,
      filters?: Record<string, unknown>
    ) => {
      setIsLoading(true)
      setError(null)

      try {
        const response = await airpointsMasterClient.adminBulkAction(action, amount, filters)

        if (response.success) {
          return response.data || { affected_users: 0, details: 'Bulk operation completed' }
        } else {
          const errorMsg = response.error || 'Bulk action failed'
          setError(errorMsg)
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error'
        setError(errorMsg)
        return null
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  /**
   * Clear error message
   */
  const clearError = useCallback(() => {
    setError(null)
  }, [])

  /**
   * Refresh all data
   */
  const refreshAll = useCallback(
    async (wallet: string = walletAddress) => {
      if (!wallet) {
        setError('Wallet address is required')
        return
      }

      await Promise.all([
        fetchBalance(wallet),
        fetchHistory(wallet),
        fetchSlaveBalances(wallet),
      ])
    },
    [walletAddress, fetchBalance, fetchHistory, fetchSlaveBalances]
  )

  /**
   * Auto-fetch on mount if wallet is provided
   */
  useEffect(() => {
    if (autoFetch && walletAddress) {
      refreshAll(walletAddress)
    }
  }, [walletAddress, autoFetch, refreshAll])

  return {
    // State
    balance,
    history,
    slaveBalances,
    isLoading,
    error,

    // Methods
    fetchBalance,
    fetchHistory,
    fetchSlaveBalances,
    earnPoints,
    redeemPoints,
    adminResetUser,
    adminBulkAction,
    refreshAll,
    clearError,
  }
}

