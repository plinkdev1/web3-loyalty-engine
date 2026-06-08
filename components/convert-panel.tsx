'use client'

import React from 'react'
import { Card } from '@/components/ui/card'
import { useAuth } from '@/context/auth-context'
import { AlertCircle, ArrowRight, Zap, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface ConversionRate {
  id: string
  token_name: string
  symbol: string
  display_name: string
  conversion_rate: number
  min_conversion_amount: number
  max_conversion_amount: number
  tier_fees: {
    bronze: number
    silver: number
    gold: number
    platinum: number
  }
}

interface PreviewData {
  airpoints_input: number
  conversion_fee: number
  fee_percentage: number
  token_amount: number
  total_airpoints_cost: number
  exchange_rate: number
  user_tier: string
  token_name: string
  token_symbol: string
  available_balance: number
  has_sufficient_balance: boolean
  completion_time_seconds: number
}

export function ConvertPanel() {
  const { user } = useAuth()
  const [tokens, setTokens] = React.useState<ConversionRate[]>([])
  const [selectedToken, setSelectedToken] = React.useState<string>('')
  const [airpointsAmount, setAirpointsAmount] = React.useState<string>('')
  const [preview, setPreview] = React.useState<PreviewData | null>(null)
  const [isLoading, setIsLoading] = React.useState(false)
  const [isConverting, setIsConverting] = React.useState(false)
  const [error, setError] = React.useState('')
  const [success, setSuccess] = React.useState('')
  const [showConfirmation, setShowConfirmation] = React.useState(false)
  const [conversionHistory, setConversionHistory] = React.useState<any[]>([])

  React.useEffect(() => {
    if (user?.id) {
      fetchTokenRates()
      fetchConversionHistory()
    }
  }, [user?.id])

  const fetchTokenRates = async () => {
    try {
      setIsLoading(true)
      const res = await fetch('/api/convert/rates')
      
      if (res.ok) {
        const data = await res.json()
        setTokens(data.tokens || [])
        if (data.tokens && data.tokens.length > 0) {
          setSelectedToken(data.tokens[0].id)
        }
      }
    } catch (err) {
      console.error('[v0] Error fetching token rates:', err)
      setError('Failed to load conversion rates')
    } finally {
      setIsLoading(false)
    }
  }

  const fetchConversionHistory = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) return

      const res = await fetch('/api/convert/history?limit=5&offset=0', {
        headers: { 'Authorization': `Bearer ${session.access_token}` },
      })

      if (res.ok) {
        const data = await res.json()
        setConversionHistory(data.conversions || [])
      }
    } catch (err) {
      console.error('[v0] Error fetching conversion history:', err)
    }
  }

  const handlePreview = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    
    if (!airpointsAmount || !selectedToken) {
      setError('Please enter an amount and select a token')
      return
    }

    try {
      setIsLoading(true)
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        setError('Not authenticated')
        return
      }

      const res = await fetch('/api/convert/preview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          airpoints_amount: parseInt(airpointsAmount),
          token_id: selectedToken,
        }),
      })

      if (res.ok) {
        const data = await res.json()
        setPreview(data)
        setSuccess('')
      } else {
        const errData = await res.json()
        setError(errData.error || 'Failed to preview conversion')
        setPreview(null)
      }
    } catch (err) {
      console.error('[v0] Error previewing conversion:', err)
      setError('Failed to preview conversion')
    } finally {
      setIsLoading(false)
    }
  }

  const handleExecuteConversion = async () => {
    if (!preview) return

    try {
      setIsConverting(true)
      setError('')
      
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        setError('Not authenticated')
        return
      }

      const res = await fetch('/api/convert/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          airpoints_amount: preview.airpoints_input,
          token_id: selectedToken,
          wallet_address: 'default_wallet',
        }),
      })

      if (res.ok) {
        const data = await res.json()
        setSuccess(`Conversion successful! You received ${data.token_amount.toFixed(4)} ${data.token_symbol}`)
        setAirpointsAmount('')
        setPreview(null)
        setShowConfirmation(false)
        setTimeout(() => {
          fetchConversionHistory()
        }, 1000)
      } else {
        const errData = await res.json()
        setError(errData.error || 'Conversion failed')
      }
    } catch (err) {
      console.error('[v0] Error executing conversion:', err)
      setError('Failed to execute conversion')
    } finally {
      setIsConverting(false)
    }
  }

  const handleQuickSelect = (percentage: number) => {
    if (preview?.available_balance) {
      const amount = Math.floor(preview.available_balance * percentage / 100)
      setAirpointsAmount(amount.toString())
    }
  }

  const selectedTokenData = tokens.find(t => t.id === selectedToken)

  return (
    <div className="space-y-6">
      {/* Main Conversion Card */}
      <Card className="p-6 border-2 border-blue-200 dark:border-blue-900 bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900">
        <div className="space-y-6">
          {/* Header */}
          <div>
            <h2 className="text-2xl font-bold text-blue-900 dark:text-blue-100 flex items-center gap-2">
              <Zap className="w-6 h-6" />
              Convert to {selectedTokenData?.token_symbol || 'TOKEN'}
            </h2>
            <p className="text-sm text-blue-700 dark:text-blue-300 mt-2">
              Exchange your Airpoints for blockchain tokens and boost your portfolio value
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handlePreview} className="space-y-4">
            {/* Token Selector */}
            <div>
              <label className="block text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
                Select Token
              </label>
              <Select value={selectedToken} onValueChange={setSelectedToken}>
                <SelectTrigger className="bg-white dark:bg-slate-800 border-blue-300 dark:border-blue-700">
                  <SelectValue placeholder="Select a token" />
                </SelectTrigger>
                <SelectContent>
                  {tokens.map(token => (
                    <SelectItem key={token.id} value={token.id}>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{token.display_name}</span>
                        <span className="text-xs text-gray-500">({token.symbol})</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Amount Input */}
            <div>
              <label className="block text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
                Amount to Convert (Airpoints)
              </label>
              <Input
                type="number"
                placeholder="Enter amount"
                value={airpointsAmount}
                onChange={(e) => setAirpointsAmount(e.target.value)}
                className="bg-white dark:bg-slate-800 border-blue-300 dark:border-blue-700 text-lg"
                min={selectedTokenData?.min_conversion_amount || 100}
                max={selectedTokenData?.max_conversion_amount || 50000}
              />
              {selectedTokenData && (
                <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                  Min: {selectedTokenData.min_conversion_amount} | Max: {selectedTokenData.max_conversion_amount}
                </p>
              )}
            </div>

            {/* Quick Select Buttons */}
            {preview?.available_balance && (
              <div className="grid grid-cols-4 gap-2">
                {[10, 25, 50, 100].map(pct => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleQuickSelect(pct)}
                    className="py-2 px-3 text-xs font-semibold rounded-lg bg-blue-200 hover:bg-blue-300 dark:bg-blue-800 dark:hover:bg-blue-700 text-blue-900 dark:text-blue-100 transition-colors"
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            )}

            {/* Preview Button */}
            <Button
              type="submit"
              disabled={isLoading || !airpointsAmount}
              className="w-full bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-700 text-white font-semibold py-2"
            >
              {isLoading ? 'Calculating...' : 'Preview Conversion'}
            </Button>
          </form>

          {/* Error Display */}
          {error && (
            <div className="p-4 rounded-lg bg-red-100 dark:bg-red-900 border border-red-300 dark:border-red-700 flex gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700 dark:text-red-200">{error}</p>
            </div>
          )}

          {/* Success Display */}
          {success && (
            <div className="p-4 rounded-lg bg-green-100 dark:bg-green-900 border border-green-300 dark:border-green-700">
              <p className="text-sm text-green-700 dark:text-green-200">{success}</p>
            </div>
          )}
        </div>
      </Card>

      {/* Preview Card */}
      {preview && (
        <Card className="p-6 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 border-2 border-green-200 dark:border-green-900">
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Conversion Preview</h3>

            {/* Preview Details Grid */}
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {/* Airpoints Input */}
              <div className="p-3 rounded-lg bg-white dark:bg-slate-700">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">You Pay</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white">
                  {preview.airpoints_input.toLocaleString()} AP
                </p>
              </div>

              {/* Fee */}
              <div className="p-3 rounded-lg bg-white dark:bg-slate-700">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Fee ({preview.fee_percentage}%)</p>
                <p className="text-lg font-bold text-red-600 dark:text-red-400">
                  {preview.conversion_fee.toLocaleString()} AP
                </p>
              </div>

              {/* Total Cost */}
              <div className="p-3 rounded-lg bg-white dark:bg-slate-700">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Total Cost</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white">
                  {preview.total_airpoints_cost.toLocaleString()} AP
                </p>
              </div>

              {/* Token Amount */}
              <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">You Get</p>
                <p className="text-lg font-bold text-green-600 dark:text-green-400">
                  {preview.token_amount.toFixed(4)} {preview.token_symbol}
                </p>
              </div>
            </div>

            {/* User Info */}
            <div className="flex justify-between items-center p-3 rounded-lg bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800">
              <div>
                <p className="text-xs text-gray-600 dark:text-gray-400">Your Tier</p>
                <p className="font-semibold text-slate-900 dark:text-white capitalize">{preview.user_tier}</p>
              </div>
              <div>
                <p className="text-xs text-gray-600 dark:text-gray-400">Available Balance</p>
                <p className="font-semibold text-slate-900 dark:text-white">{preview.available_balance.toLocaleString()} AP</p>
              </div>
              <div>
                <p className="text-xs text-gray-600 dark:text-gray-400">Time</p>
                <p className="font-semibold text-slate-900 dark:text-white">{preview.completion_time_seconds}s</p>
              </div>
            </div>

            {/* Insufficient Balance Warning */}
            {!preview.has_sufficient_balance && (
              <div className="p-3 rounded-lg bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-800 flex gap-2">
                <AlertCircle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0" />
                <p className="text-sm text-yellow-700 dark:text-yellow-200">
                  Insufficient balance for this conversion. You need {preview.total_airpoints_cost - preview.available_balance} more Airpoints.
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-3">
              <Button
                onClick={() => {
                  setPreview(null)
                  setAirpointsAmount('')
                }}
                variant="outline"
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={() => setShowConfirmation(true)}
                disabled={!preview.has_sufficient_balance || isConverting}
                className="flex-1 bg-green-600 hover:bg-green-700 dark:bg-green-600 dark:hover:bg-green-700 text-white font-semibold"
              >
                {isConverting ? 'Converting...' : 'Convert Now'}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Confirmation Modal */}
      {showConfirmation && preview && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full p-6 bg-white dark:bg-slate-900">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-4">Confirm Conversion</h3>
            
            <div className="space-y-3 mb-6 p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="text-gray-600 dark:text-gray-400">Spend</span>
                <span className="font-bold text-slate-900 dark:text-white">{preview.total_airpoints_cost.toLocaleString()} AP</span>
              </div>
              <div className="border-t border-gray-200 dark:border-gray-700 pt-3 flex justify-between items-center">
                <span className="text-gray-600 dark:text-gray-400">Receive</span>
                <span className="font-bold text-green-600 dark:text-green-400">{preview.token_amount.toFixed(4)} {preview.token_symbol}</span>
              </div>
            </div>

            <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
              This action cannot be undone. Your Airpoints balance will be reduced immediately.
            </p>

            <div className="flex gap-3">
              <Button
                onClick={() => setShowConfirmation(false)}
                variant="outline"
                className="flex-1"
                disabled={isConverting}
              >
                Cancel
              </Button>
              <Button
                onClick={handleExecuteConversion}
                disabled={isConverting}
                className="flex-1 bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-700 text-white font-semibold"
              >
                {isConverting ? 'Processing...' : 'Confirm & Convert'}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Recent Conversions */}
      {conversionHistory.length > 0 && (
        <Card className="p-6">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Recent Conversions
          </h3>
          <div className="space-y-2">
            {conversionHistory.map(conv => (
              <div key={conv.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 flex justify-between items-center text-sm">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {conv.airpoints_amount} AP → {conv.token_amount?.toFixed(4)} {conv.tokens_config?.symbol}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {new Date(conv.created_at).toLocaleDateString()} • Status: <span className="font-semibold capitalize">{conv.status}</span>
                  </p>
                </div>
                {conv.status === 'completed' && (
                  <div className="text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-2 py-1 rounded-full font-semibold">
                    ✓ Completed
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
