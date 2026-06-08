'use client'

import React from 'react'
import { Card } from '@/components/ui/card'
import { useAuth } from '@/context/auth-context'
import { AlertCircle, TrendingUp, Users, Zap, DollarSign } from 'lucide-react'

interface ConversionStats {
  overall: {
    total_conversions: number
    total_airpoints_converted: number
    total_fees_collected: number
    total_tokens_minted: number
    average_fee_per_conversion: number
  }
  by_tier: Record<string, any>
  by_token: Record<string, any>
  daily_trends: Array<{
    date: string
    conversions: number
    airpoints: number
    fees: number
    tokens: number
  }>
  last_updated: string
}

export function AdminConversionStats() {
  const { user } = useAuth()
  const [stats, setStats] = React.useState<ConversionStats | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState('')

  React.useEffect(() => {
    if (user?.id) {
      fetchStats()
    }
  }, [user?.id])

  const fetchStats = async () => {
    try {
      setIsLoading(true)
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        setError('Not authenticated')
        return
      }

      const res = await fetch('/api/admin/conversions/stats', {
        headers: { 'Authorization': `Bearer ${session.access_token}` },
      })

      if (res.ok) {
        const data = await res.json()
        setStats(data)
        setError('')
      } else {
        const errData = await res.json()
        setError(errData.error || 'Failed to fetch stats')
      }
    } catch (err) {
      console.error('[v0] Error fetching conversion stats:', err)
      setError('Failed to fetch conversion statistics')
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-gray-500 dark:text-gray-400">Loading conversion statistics...</p>
      </div>
    )
  }

  if (error) {
    return (
      <Card className="p-6 border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-900/20">
        <div className="flex gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-red-900 dark:text-red-200">Error Loading Stats</h3>
            <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
            <button
              onClick={fetchStats}
              className="text-sm text-red-600 dark:text-red-400 hover:underline mt-2 font-semibold"
            >
              Retry
            </button>
          </div>
        </div>
      </Card>
    )
  }

  if (!stats) {
    return (
      <Card className="p-6">
        <p className="text-center text-gray-500 dark:text-gray-400">No conversion data available yet</p>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Overall Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Conversions */}
        <Card className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/30 border-blue-200 dark:border-blue-800">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-blue-900 dark:text-blue-200">Total Conversions</p>
            <Zap className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">
            {stats.overall.total_conversions.toLocaleString()}
          </p>
        </Card>

        {/* Total Airpoints Converted */}
        <Card className="p-4 bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/30 dark:to-purple-800/30 border-purple-200 dark:border-purple-800">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-purple-900 dark:text-purple-200">AP Converted</p>
            <TrendingUp className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          </div>
          <p className="text-2xl font-bold text-purple-900 dark:text-purple-100">
            {stats.overall.total_airpoints_converted.toLocaleString()}
          </p>
        </Card>

        {/* Total Fees Collected */}
        <Card className="p-4 bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/30 dark:to-green-800/30 border-green-200 dark:border-green-800">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-green-900 dark:text-green-200">Fees Collected</p>
            <DollarSign className="w-4 h-4 text-green-600 dark:text-green-400" />
          </div>
          <p className="text-2xl font-bold text-green-900 dark:text-green-100">
            {stats.overall.total_fees_collected.toLocaleString()} AP
          </p>
        </Card>

        {/* Total Tokens Minted */}
        <Card className="p-4 bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-900/30 dark:to-orange-800/30 border-orange-200 dark:border-orange-800">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-orange-900 dark:text-orange-200">Tokens Minted</p>
            <Users className="w-4 h-4 text-orange-600 dark:text-orange-400" />
          </div>
          <p className="text-2xl font-bold text-orange-900 dark:text-orange-100">
            {stats.overall.total_tokens_minted.toLocaleString()}
          </p>
        </Card>

        {/* Average Fee */}
        <Card className="p-4 bg-gradient-to-br from-red-50 to-red-100 dark:from-red-900/30 dark:to-red-800/30 border-red-200 dark:border-red-800">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-red-900 dark:text-red-200">Avg Fee</p>
            <Zap className="w-4 h-4 text-red-600 dark:text-red-400" />
          </div>
          <p className="text-2xl font-bold text-red-900 dark:text-red-100">
            {stats.overall.average_fee_per_conversion.toLocaleString()} AP
          </p>
        </Card>
      </div>

      {/* By Tier Breakdown */}
      <Card className="p-6">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Conversions by Tier</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Object.entries(stats.by_tier).map(([tier, tierStats]: [string, any]) => (
            <div key={tier} className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <p className="text-sm font-semibold text-slate-900 dark:text-white capitalize mb-3">{tier}</p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Conversions:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{tierStats.conversions}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">AP Converted:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{tierStats.airpoints.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Fees:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{tierStats.fees.toLocaleString()}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-gray-600 dark:text-gray-400">Tokens:</span>
                  <span className="font-semibold text-green-600 dark:text-green-400">{tierStats.tokens.toFixed(2)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* By Token Breakdown */}
      <Card className="p-6">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Conversions by Token</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(stats.by_token).map(([tokenName, tokenStats]: [string, any]) => (
            <div key={tokenName} className="p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
              <p className="text-sm font-semibold text-blue-900 dark:text-blue-100 mb-3">{tokenName}</p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Conversions:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{tokenStats.conversions}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">AP Converted:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{tokenStats.airpoints.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Fees:</span>
                  <span className="font-semibold text-green-600 dark:text-green-400">{tokenStats.fees.toLocaleString()}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-blue-200 dark:border-blue-800">
                  <span className="text-gray-600 dark:text-gray-400">Tokens:</span>
                  <span className="font-semibold text-orange-600 dark:text-orange-400">{tokenStats.tokens.toFixed(4)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Daily Trends */}
      {stats.daily_trends.length > 0 && (
        <Card className="p-6">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Daily Trends (Last 30 Days)</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="text-left py-2 px-3 font-semibold text-slate-900 dark:text-white">Date</th>
                  <th className="text-right py-2 px-3 font-semibold text-slate-900 dark:text-white">Conversions</th>
                  <th className="text-right py-2 px-3 font-semibold text-slate-900 dark:text-white">AP Converted</th>
                  <th className="text-right py-2 px-3 font-semibold text-slate-900 dark:text-white">Fees</th>
                  <th className="text-right py-2 px-3 font-semibold text-slate-900 dark:text-white">Tokens</th>
                </tr>
              </thead>
              <tbody>
                {stats.daily_trends.slice(-30).reverse().map(day => (
                  <tr key={day.date} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-3 text-gray-700 dark:text-gray-300">{day.date}</td>
                    <td className="py-3 px-3 text-right text-slate-900 dark:text-white font-semibold">{day.conversions}</td>
                    <td className="py-3 px-3 text-right text-slate-900 dark:text-white font-semibold">{day.airpoints.toLocaleString()}</td>
                    <td className="py-3 px-3 text-right text-green-600 dark:text-green-400 font-semibold">{day.fees.toLocaleString()}</td>
                    <td className="py-3 px-3 text-right text-orange-600 dark:text-orange-400 font-semibold">{day.tokens.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Last Updated */}
      <div className="text-xs text-gray-500 dark:text-gray-400 text-center">
        Last updated: {new Date(stats.last_updated).toLocaleString()}
      </div>
    </div>
  )
}
