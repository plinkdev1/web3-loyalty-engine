/**
 * @airpoints/sdk/react - React Hooks for Airpoints SDK
 * Provides React hooks for easy integration with Airpoints
 */

import { useEffect, useState, useCallback, useRef } from 'react'
import { AirpointsSDK } from './client'
import { Balance, Transaction, TransactionResponse, UserRole, HistoryResponse, AirpointsError } from './types'

interface UseAirpointsBalanceOptions {
  refreshInterval?: number
  walletAddress?: string
}

/**
 * Hook to fetch and cache user's Airpoints balance
 */
export function useAirpointsBalance(sdk: AirpointsSDK, options?: UseAirpointsBalanceOptions) {
  const [balance, setBalance] = useState<Balance | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<AirpointsError | null>(null)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  const refetch = useCallback(async () => {
    try {
      setLoading(true)
      const data = await sdk.getBalance(options?.walletAddress)
      setBalance(data)
      setError(null)
    } catch (err) {
      setError(err as AirpointsError)
    } finally {
      setLoading(false)
    }
  }, [sdk, options?.walletAddress])

  useEffect(() => {
    if (!sdk.isAuthenticated()) {
      setError(new Error('SDK not authenticated') as unknown as AirpointsError)
      setLoading(false)
      return
    }

    // Initial fetch
    refetch()

    // Set up auto-refresh if interval specified
    if (options?.refreshInterval && options.refreshInterval > 0) {
      intervalRef.current = setInterval(refetch, options.refreshInterval)
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [refetch, sdk, options?.refreshInterval])

  return { balance, loading, error, refetch }
}

/**
 * Hook to earn Airpoints
 */
export function useEarnAirpoints(sdk: AirpointsSDK) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<AirpointsError | null>(null)

  const earn = useCallback(
    async (
      amount: number,
      type: string,
      description: string,
      sourceApp: string,
      walletAddress?: string
    ): Promise<TransactionResponse> => {
      try {
        setLoading(true)
        setError(null)
        const result = await sdk.earnPoints(amount, type, description, sourceApp, walletAddress)
        return result
      } catch (err) {
        const error = err as AirpointsError
        setError(error)
        throw error
      } finally {
        setLoading(false)
      }
    },
    [sdk]
  )

  return { earn, loading, error }
}

/**
 * Hook to redeem Airpoints
 */
export function useRedeemAirpoints(sdk: AirpointsSDK) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<AirpointsError | null>(null)

  const redeem = useCallback(
    async (amount: number, reason: string, walletAddress?: string): Promise<TransactionResponse> => {
      try {
        setLoading(true)
        setError(null)
        const result = await sdk.redeemPoints(amount, reason, walletAddress)
        return result
      } catch (err) {
        const error = err as AirpointsError
        setError(error)
        throw error
      } finally {
        setLoading(false)
      }
    },
    [sdk]
  )

  return { redeem, loading, error }
}

/**
 * Hook to fetch transaction history
 */
export function useAirpointsHistory(
  sdk: AirpointsSDK,
  options?: { limit?: number; offset?: number; actionType?: string; walletAddress?: string }
) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<AirpointsError | null>(null)

  const refetch = useCallback(async () => {
    try {
      setLoading(true)
      const data = await sdk.getHistory(
        options?.limit,
        options?.offset,
        options?.actionType,
        options?.walletAddress
      )
      setTransactions(data.transactions)
      setTotal(data.total)
      setError(null)
    } catch (err) {
      setError(err as AirpointsError)
    } finally {
      setLoading(false)
    }
  }, [sdk, options?.limit, options?.offset, options?.actionType, options?.walletAddress])

  useEffect(() => {
    if (!sdk.isAuthenticated()) {
      setError(new Error('SDK not authenticated') as unknown as AirpointsError)
      setLoading(false)
      return
    }

    refetch()
  }, [refetch, sdk])

  return { transactions, total, loading, error, refetch }
}

/**
 * Hook to check user role and permissions
 */
export function useAirpointsRole(sdk: AirpointsSDK, walletAddress?: string) {
  const [role, setRole] = useState<UserRole | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<AirpointsError | null>(null)

  const refetch = useCallback(async () => {
    try {
      setLoading(true)
      const data = await sdk.checkRole(walletAddress)
      setRole(data)
      setError(null)
    } catch (err) {
      setError(err as AirpointsError)
    } finally {
      setLoading(false)
    }
  }, [sdk, walletAddress])

  useEffect(() => {
    if (!sdk.isAuthenticated()) {
      setError(new Error('SDK not authenticated') as unknown as AirpointsError)
      setLoading(false)
      return
    }

    refetch()
  }, [refetch, sdk])

  return { role, loading, error, refetch }
}
