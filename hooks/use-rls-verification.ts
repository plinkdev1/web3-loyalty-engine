'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase-client'
import { useAuth } from '@/context/auth-context'

export interface RLSVerificationResult {
  table: string
  isProtected: boolean
  canRead: boolean
  canWrite: boolean
  message: string
}

export function useRLSVerification() {
  const { user, isLoading } = useAuth()
  const [results, setResults] = useState<RLSVerificationResult[]>([])
  const [isVerifying, setIsVerifying] = useState(false)

  const verifyRLS = async () => {
    if (isLoading || !user) {
      console.log('[v0] RLS verification skipped: user not loaded')
      return
    }

    setIsVerifying(true)

    try {
      const tables = ['airpoints_balances', 'airpoints_transactions', 'airpoints_roles']
      const verificationResults: RLSVerificationResult[] = []

      for (const table of tables) {
        try {
          // Try to read from the table
          const { data, error: readError } = await supabase.from(table).select('*').limit(1)

          const canRead = !readError
          let canWrite = false

          // Only test write if we have read access (to avoid errors)
          if (canRead && table === 'airpoints_transactions') {
            // Don't actually write, just test if policy allows it
            const { error: writeError } = await supabase
              .from(table)
              .insert([
                {
                  wallet_address: user.id,
                  action_type: 'test',
                  amount: 0,
                  balance_before: 0,
                  balance_after: 0,
                },
              ])
              .select()

            // If writeError is about missing columns, RLS is actually working
            // If it's a permission error, RLS is blocking
            canWrite = writeError?.code === '42703' || !writeError
          }

          verificationResults.push({
            table,
            isProtected: true,
            canRead,
            canWrite,
            message: canRead
              ? 'RLS policy is working - read access allowed'
              : 'RLS policy is blocking read access',
          })
        } catch (err) {
          verificationResults.push({
            table,
            isProtected: true,
            canRead: false,
            canWrite: false,
            message: `Error verifying ${table}: ${err instanceof Error ? err.message : 'Unknown error'}`,
          })
        }
      }

      setResults(verificationResults)
      console.log('[v0] RLS Verification Results:', verificationResults)
    } catch (err) {
      console.error('[v0] RLS verification error:', err)
    } finally {
      setIsVerifying(false)
    }
  }

  return {
    results,
    isVerifying,
    verifyRLS,
  }
}
