'use client'

import { useCallback, useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { AlertCircle, Zap, CheckCircle2, Loader2, Flame } from 'lucide-react'
import { authedFetch } from '@/lib/authed-fetch'

interface BurnPerk {
  id: string
  name: string
  description: string
  cost_points: number
  perk_type: string
  metadata: Record<string, any>
  already_unlocked: boolean
}

interface BurnHistory {
  id: string
  perk_id: string
  points_burned: number
  unlocked_at: string
  burn_perks: {
    name: string
    description: string
    perk_type: string
    cost_points: number
  }
}

const PERK_TYPE_COLORS: Record<string, string> = {
  badge: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  multiplier_boost: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  exclusive_access: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  nft_unlock: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
  custom: 'bg-muted text-muted-foreground',
}

export function BurnPanel() {
  const [perks, setPerks] = useState<BurnPerk[]>([])
  const [history, setHistory] = useState<BurnHistory[]>([])
  const [balance, setBalance] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [burningId, setBurningId] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    try {
      const [pRes, hRes, bRes] = await Promise.all([
        authedFetch('/api/burn/perks'),
        authedFetch('/api/burn/history'),
        authedFetch('/api/airpoints/balance'),
      ])

      if (pRes.ok) {
        const p = await pRes.json()
        setPerks(p.perks || [])
      }
      if (hRes.ok) {
        const h = await hRes.json()
        setHistory(h.history || [])
      }
      if (bRes.ok) {
        const b = await bRes.json()
        setBalance(b.balance || 0)
      }
    } catch {
      setError('Failed to load. Please ensure you are logged in.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])

  const handleBurn = useCallback(async (perk: BurnPerk) => {
    if (perk.already_unlocked) return
    setError(null)
    setSuccessMsg(null)
    setBurningId(perk.id)
    try {
      const res = await authedFetch('/api/burn/execute', {
        method: 'POST',
        body: JSON.stringify({ perkId: perk.id }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to burn')
        return
      }
      setSuccessMsg(data.message)
      await loadData()
    } catch {
      setError('Request failed')
    } finally {
      setBurningId(null)
    }
  }, [loadData])

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Flame className="h-6 w-6 text-orange-500" />
            Burn Perks
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Permanently burn Airpoints to unlock exclusive perks and benefits.
            Burned points are removed from circulation forever.
          </p>
        </div>
        <Card className="px-4 py-2 text-right">
          <p className="text-xs text-muted-foreground">Your Balance</p>
          <p className="text-lg font-bold">{balance.toLocaleString()}</p>
        </Card>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-green-500/50 bg-green-50 dark:bg-green-900/20 p-3 text-sm text-green-700 dark:text-green-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {successMsg}
        </div>
      )}

      <div>
        <h3 className="font-semibold mb-3">Available Perks</h3>
        {perks.length === 0 ? (
          <Card className="p-6 text-center text-muted-foreground">No perks available at this time.</Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {perks.map(perk => (
              <Card
                key={perk.id}
                className={`p-4 space-y-3 ${perk.already_unlocked ? 'opacity-60' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="font-semibold">{perk.name}</p>
                    <Badge className={`text-xs ${PERK_TYPE_COLORS[perk.perk_type] || PERK_TYPE_COLORS.custom}`}>
                      {perk.perk_type.replace('_', ' ')}
                    </Badge>
                  </div>
                  {perk.already_unlocked && (
                    <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                  )}
                </div>
                <p className="text-sm text-muted-foreground">{perk.description}</p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Zap className="h-4 w-4 text-orange-500" />
                    <span className="text-lg font-bold text-orange-500">
                      {perk.cost_points.toLocaleString()}
                    </span>
                    <span className="text-xs text-muted-foreground">pts</span>
                  </div>
                  <Button
                    size="sm"
                    disabled={
                      balance < perk.cost_points ||
                      perk.already_unlocked ||
                      burningId === perk.id
                    }
                    onClick={() => handleBurn(perk)}
                    variant={perk.already_unlocked ? 'outline' : 'default'}
                  >
                    {burningId === perk.id ? (
                      <><Loader2 className="h-3 w-3 animate-spin mr-1" />Burning...</>
                    ) : perk.already_unlocked ? (
                      'Unlocked'
                    ) : balance < perk.cost_points ? (
                      'Insufficient'
                    ) : (
                      <><Flame className="h-3 w-3 mr-1" />Burn</>
                    )}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {history.length > 0 && (
        <div>
          <h3 className="font-semibold mb-3">Your Unlocked Perks</h3>
          <div className="space-y-2">
            {history.map(h => (
              <Card key={h.id} className="p-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm">{h.burn_perks?.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Unlocked {new Date(h.unlocked_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-orange-500">
                    -{h.points_burned.toLocaleString()} pts
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
