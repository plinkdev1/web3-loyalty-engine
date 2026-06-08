'use client'

import { useState, useEffect } from 'react'
import { Card } from '@/components/ui/card'
import { AlertCircle, CheckCircle, Lock, TrendingUp, Unlock } from 'lucide-react'

type Pool = {
  id: string
  pool_name: string
  description: string
  lock_duration_days: number
  apr_boost: number
  min_stake_amount: number
  total_staked: number
  total_stakers: number
}

type Stake = {
  id: string
  amount_staked: number
  stake_start_date: string
  unlock_date: string
  status: string
  total_rewards_earned: number
  last_reward_claim: string | null
  airpoints_stake_pools: {
    pool_name: string
    lock_duration_days: number
    apr_boost: number
  }
}

export function StakingPanel() {
  const [pools, setPools] = useState<Pool[]>([])
  const [stakes, setStakes] = useState<Stake[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [selectedPool, setSelectedPool] = useState<Pool | null>(null)
  const [stakeAmount, setStakeAmount] = useState('')
  const [claiming, setClaiming] = useState<string | null>(null)
  const [unstaking, setUnstaking] = useState<string | null>(null)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) return

      const [poolsRes, stakesRes] = await Promise.all([
        fetch('/api/staking/pools', {
          headers: { 'Authorization': `Bearer ${session.access_token}` },
        }),
        fetch('/api/staking/stake', {
          headers: { 'Authorization': `Bearer ${session.access_token}` },
        })
      ])

      if (poolsRes.ok) {
        const poolsData = await poolsRes.json()
        setPools(poolsData.pools || [])
      }

      if (stakesRes.ok) {
        const stakesData = await stakesRes.json()
        setStakes(stakesData.stakes || [])
      }
    } catch (err) {
      console.error('[v0] Error fetching data:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleStake = async () => {
    if (!selectedPool) return

    const amount = parseInt(stakeAmount)
    if (amount < selectedPool.min_stake_amount) {
      setError(`Minimum stake is ${selectedPool.min_stake_amount} Airpoints`)
      return
    }

    setError('')
    setSuccess('')
    setLoading(true)

    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) {
        setError('Please log in')
        return
      }

      const res = await fetch('/api/staking/stake', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          pool_id: selectedPool.id,
          amount: amount,
        }),
      })

      const data = await res.json()

      if (res.ok) {
        setSuccess(`Successfully staked ${amount} Airpoints!`)
        setShowModal(false)
        setSelectedPool(null)
        setStakeAmount('')
        await fetchData()
      } else {
        setError(data.error || 'Staking failed')
      }
    } catch (err) {
      console.error('[v0] Error staking:', err)
      setError('Failed to create stake')
    } finally {
      setLoading(false)
    }
  }

  const handleClaim = async (stakeId: string) => {
    setClaiming(stakeId)
    setError('')
    setSuccess('')

    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) return

      const res = await fetch('/api/staking/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ stake_id: stakeId }),
      })

      const data = await res.json()

      if (res.ok) {
        setSuccess(`Claimed ${data.reward_amount} Airpoints reward!`)
        await fetchData()
      } else {
        setError(data.error || 'Claim failed')
      }
    } catch (err) {
      console.error('[v0] Error claiming:', err)
      setError('Failed to claim rewards')
    } finally {
      setClaiming(null)
    }
  }

  const handleUnstake = async (stakeId: string) => {
    if (!confirm('Are you sure you want to unstake? Early withdrawal incurs a 20% penalty.')) return

    setUnstaking(stakeId)
    setError('')
    setSuccess('')

    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) return

      const res = await fetch('/api/staking/unstake', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ stake_id: stakeId }),
      })

      const data = await res.json()

      if (res.ok) {
        const msg = data.is_early
          ? `Unstaked with ${data.penalty} penalty. Returned ${data.returned_amount} Airpoints.`
          : `Unstaked ${data.returned_amount} Airpoints successfully!`
        setSuccess(msg)
        await fetchData()
      } else {
        setError(data.error || 'Unstake failed')
      }
    } catch (err) {
      console.error('[v0] Error unstaking:', err)
      setError('Failed to unstake')
    } finally {
      setUnstaking(null)
    }
  }

  const isUnlocked = (unlockDate: string) => new Date(unlockDate) <= new Date()

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
          <Lock className="w-6 h-6" />
          Stake Airpoints
        </h2>

        {error && (
          <div className="mb-4 p-3 bg-red-100 dark:bg-red-900 border border-red-300 dark:border-red-700 rounded-lg flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-200" />
            <p className="text-sm text-red-600 dark:text-red-200">{error}</p>
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 bg-green-100 dark:bg-green-900 border border-green-300 dark:border-green-700 rounded-lg flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-200" />
            <p className="text-sm text-green-600 dark:text-green-200">{success}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          {pools.map((pool) => (
            <div key={pool.id} className="border rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
              <h3 className="font-semibold text-lg mb-2">{pool.pool_name}</h3>
              <p className="text-sm text-muted-foreground mb-3">{pool.description}</p>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-xs text-muted-foreground">APR Boost</p>
                  <p className="text-2xl font-bold text-green-600">{pool.apr_boost}%</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Lock Period</p>
                  <p className="font-semibold">{pool.lock_duration_days} days</p>
                </div>
              </div>
              <div className="text-xs text-muted-foreground mb-3">
                <p>Min: {pool.min_stake_amount.toLocaleString()} pts</p>
                <p>Total Staked: {pool.total_staked.toLocaleString()} pts ({pool.total_stakers} stakers)</p>
              </div>
              <button
                onClick={() => {
                  setSelectedPool(pool)
                  setShowModal(true)
                }}
                className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                Stake Now
              </button>
            </div>
          ))}
        </div>
      </Card>

      {/* Active Stakes */}
      <Card className="p-6">
        <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5" />
          Your Stakes
        </h3>
        <div className="space-y-3">
          {stakes.filter(s => s.status === 'active').map((stake) => (
            <div key={stake.id} className="border rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="font-medium">{stake.airpoints_stake_pools.pool_name}</p>
                  <p className="text-2xl font-bold">{stake.amount_staked.toLocaleString()} <span className="text-sm font-normal text-muted-foreground">pts staked</span></p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Total Rewards</p>
                  <p className="text-lg font-bold text-green-600">{stake.total_rewards_earned.toLocaleString()} pts</p>
                </div>
              </div>
              <div className="flex items-center justify-between text-sm text-muted-foreground mb-3">
                <p>Unlocks: {new Date(stake.unlock_date).toLocaleDateString()}</p>
                <p className="flex items-center gap-1">
                  {isUnlocked(stake.unlock_date) ? (
                    <><Unlock className="w-4 h-4 text-green-600" /> Unlocked</>
                  ) : (
                    <><Lock className="w-4 h-4" /> Locked</>
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleClaim(stake.id)}
                  disabled={claiming === stake.id}
                  className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white rounded-lg font-medium"
                >
                  {claiming === stake.id ? 'Claiming...' : 'Claim Rewards'}
                </button>
                <button
                  onClick={() => handleUnstake(stake.id)}
                  disabled={unstaking === stake.id}
                  className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white rounded-lg font-medium"
                >
                  {unstaking === stake.id ? 'Unstaking...' : 'Unstake'}
                </button>
              </div>
            </div>
          ))}
          {stakes.filter(s => s.status === 'active').length === 0 && (
            <p className="text-center text-muted-foreground py-4">No active stakes</p>
          )}
        </div>
      </Card>

      {/* Stake Modal */}
      {showModal && selectedPool && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold mb-4">Stake Airpoints</h3>
            <p className="mb-4">Lock your Airpoints for <strong>{selectedPool.lock_duration_days} days</strong> to earn <strong>{selectedPool.apr_boost}% APR</strong>.</p>
            
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">Amount to Stake</label>
              <input
                type="number"
                value={stakeAmount}
                onChange={(e) => setStakeAmount(e.target.value)}
                placeholder={`Min: ${selectedPool.min_stake_amount}`}
                min={selectedPool.min_stake_amount}
                className="w-full px-3 py-2 border rounded-lg bg-background"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Minimum: {selectedPool.min_stake_amount.toLocaleString()} Airpoints
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowModal(false)
                  setSelectedPool(null)
                  setStakeAmount('')
                }}
                className="flex-1 px-4 py-2 border rounded-lg font-medium hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={handleStake}
                disabled={loading || !stakeAmount}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium disabled:opacity-50"
              >
                {loading ? 'Staking...' : 'Confirm Stake'}
              </button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
