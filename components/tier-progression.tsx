'use client'

import React from 'react'
import { Card } from '@/components/ui/card'
import { useAuth } from '@/context/auth-context'
import { AlertCircle, Lock, Unlock, Trophy, Sparkles } from 'lucide-react'

interface TierData {
  currentTier: string
  currentBalance: number
  nextTierThreshold: number
  multiplier: number
  unlockedPerks: any[]
  allTiers: any[]
  tierHistory: any[]
}

export function TierProgressionPanel() {
  const { user } = useAuth()
  const [tierData, setTierData] = React.useState<TierData | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [celebration, setCelebration] = React.useState(false)

  React.useEffect(() => {
    if (user?.id) {
      fetchTierProgress()
    }
  }, [user?.id])

  const fetchTierProgress = async () => {
    try {
      setIsLoading(true)
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        setError('Not authenticated')
        return
      }

      const res = await fetch('/api/tier/progress', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
      })

      if (res.ok) {
        const data = await res.json()
        setTierData(data)
        
        // Check if there's a recent tier upgrade
        if (data.tierHistory?.[0]?.new_tier && !data.tierHistory[0].celebration_shown) {
          setCelebration(true)
          setTimeout(() => setCelebration(false), 5000)
        }
      } else {
        setError('Failed to load tier data')
      }
    } catch (err) {
      console.error('[v0] Error fetching tier progress:', err)
      setError('Error loading tier progression')
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return <div className="text-center py-12">Loading tier progression...</div>
  }

  if (!tierData) {
    return (
      <Card className="p-6">
        <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
          <AlertCircle className="w-5 h-5" />
          <p>Unable to load tier data</p>
        </div>
      </Card>
    )
  }

  const tierOrder = ['Bronze', 'Silver', 'Gold', 'Platinum']
  const currentTierIndex = tierOrder.indexOf(tierData.currentTier)
  const progressPercentage = (tierData.currentBalance / tierData.nextTierThreshold) * 100

  const getTierColor = (tier: string) => {
    const colors: Record<string, string> = {
      'Bronze': 'bg-amber-100 dark:bg-amber-900 text-amber-900 dark:text-amber-100 border-amber-300 dark:border-amber-700',
      'Silver': 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-600',
      'Gold': 'bg-yellow-100 dark:bg-yellow-900 text-yellow-900 dark:text-yellow-100 border-yellow-300 dark:border-yellow-700',
      'Platinum': 'bg-purple-100 dark:bg-purple-900 text-purple-900 dark:text-purple-100 border-purple-300 dark:border-purple-700',
    }
    return colors[tier] || 'bg-gray-100 dark:bg-gray-800'
  }

  const getTierIcon = (tier: string) => {
    const icons: Record<string, string> = {
      'Bronze': '🥉',
      'Silver': '🥈',
      'Gold': '🏆',
      'Platinum': '💎',
    }
    return icons[tier] || '⭐'
  }

  return (
    <div className="space-y-6">
      {/* Celebration Modal */}
      {celebration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <Card className="p-8 bg-gradient-to-br from-blue-500 to-purple-600 text-white max-w-md mx-4 border-none">
            <div className="text-center space-y-4">
              <Sparkles className="w-16 h-16 mx-auto" />
              <h3 className="text-3xl font-bold">Tier Upgraded!</h3>
              <p className="text-lg">Congratulations! You've reached {tierData.currentTier} tier</p>
              <p className="text-blue-100">+{tierData.unlockedPerks?.length || 0} new perks unlocked</p>
            </div>
          </Card>
        </div>
      )}

      {/* Current Tier Display */}
      <Card className={`p-6 border-2 ${getTierColor(tierData.currentTier)}`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-4xl font-bold">{getTierIcon(tierData.currentTier)}</h2>
            <h3 className="text-2xl font-bold">{tierData.currentTier} Tier</h3>
            <p className="text-sm opacity-75">Earning Multiplier: {tierData.multiplier}x</p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold">{tierData.currentBalance.toLocaleString()}</p>
            <p className="text-sm opacity-75">Current Balance</p>
          </div>
        </div>
      </Card>

      {/* Progress Bar to Next Tier */}
      {currentTierIndex < tierOrder.length - 1 && (
        <Card className="p-6">
          <h4 className="font-semibold mb-3">Progress to {tierOrder[currentTierIndex + 1]} Tier</h4>
          <div className="space-y-2">
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-blue-600 transition-all duration-300"
                style={{ width: `${Math.min(progressPercentage, 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>{tierData.currentBalance.toLocaleString()} / {tierData.nextTierThreshold.toLocaleString()} points</span>
              <span>{Math.round(progressPercentage)}%</span>
            </div>
            <p className="text-sm font-medium text-blue-600 dark:text-blue-400">
              {tierData.nextTierThreshold - tierData.currentBalance} points until next tier
            </p>
          </div>
        </Card>
      )}

      {currentTierIndex === tierOrder.length - 1 && (
        <Card className="p-6 border-2 border-purple-400 dark:border-purple-600 bg-purple-50 dark:bg-purple-950">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-purple-600 dark:text-purple-300" />
            <div>
              <p className="font-semibold">You've reached the highest tier!</p>
              <p className="text-sm text-muted-foreground">Enjoy all Platinum exclusive benefits</p>
            </div>
          </div>
        </Card>
      )}

      {/* Unlocked Perks */}
      {tierData.unlockedPerks && tierData.unlockedPerks.length > 0 && (
        <Card className="p-6">
          <h4 className="font-semibold mb-4 flex items-center gap-2">
            <Unlock className="w-5 h-5 text-green-600" />
            Unlocked Perks ({tierData.unlockedPerks.length})
          </h4>
          <div className="grid gap-3">
            {tierData.unlockedPerks.map((perk, idx) => (
              <div key={idx} className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-950 rounded-lg border border-green-200 dark:border-green-800">
                <Unlock className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-green-900 dark:text-green-100">{perk.name}</p>
                  <p className="text-sm text-green-700 dark:text-green-300">{perk.description}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Available Perks for Next Tiers */}
      {currentTierIndex < tierOrder.length - 1 && (
        <Card className="p-6">
          <h4 className="font-semibold mb-4 flex items-center gap-2">
            <Lock className="w-5 h-5 text-gray-500" />
            Available at {tierOrder[currentTierIndex + 1]} Tier
          </h4>
          <div className="grid gap-3">
            {/* This would be populated from API with locked perks for next tier */}
            <p className="text-sm text-muted-foreground">Reach {tierOrder[currentTierIndex + 1]} tier to unlock exclusive perks</p>
          </div>
        </Card>
      )}

      {/* Tier Progression Timeline */}
      {tierOrder && (
        <Card className="p-6">
          <h4 className="font-semibold mb-4">Tier Progression</h4>
          <div className="flex justify-between">
            {tierOrder.map((tier, idx) => (
              <div
                key={tier}
                className={`flex flex-col items-center gap-1 flex-1 ${idx > 0 ? 'ml-2' : ''}`}
              >
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                  idx <= currentTierIndex
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                }`}>
                  {getTierIcon(tier)}
                </div>
                <span className="text-xs font-medium text-center">{tier}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
