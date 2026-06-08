'use client'

import React from 'react'
import { Card } from '@/components/ui/card'
import { useAuth, useIsAdmin } from '@/context/auth-context'
import { AlertCircle, Plus, Edit2, Trash2, Check } from 'lucide-react'

interface Tier {
  tier: string  // Changed from tier_name to match actual schema
  min_points: number  // Changed from min_balance to match actual schema
  multiplier: number
  celebration_message?: string
  icon_emoji?: string
}

interface Perk {
  id: string
  name: string
  description: string
  tier_required: string
  feature_flag: string
  perk_value: Record<string, any>
  icon_url?: string
  is_active: boolean
}

export function AdminTierConfigPanel() {
  const { user } = useAuth()
  const isAdmin = useIsAdmin()
  const [tiers, setTiers] = React.useState<Tier[]>([])
  const [perks, setPerks] = React.useState<Perk[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [showTierForm, setShowTierForm] = React.useState(false)
  const [showPerkForm, setShowPerkForm] = React.useState(false)
  const [editingTier, setEditingTier] = React.useState<Tier | null>(null)
  const [editingPerk, setEditingPerk] = React.useState<Perk | null>(null)
  const [error, setError] = React.useState('')
  const [success, setSuccess] = React.useState('')

  const [tierFormData, setTierFormData] = React.useState({
    tier: '',  // Changed from tier_name
    min_points: 0,  // Changed from min_balance
    multiplier: 1.0,
    celebration_message: '',
    icon_emoji: '⭐',
  })

  const [perkFormData, setPerkFormData] = React.useState({
    name: '',
    description: '',
    tier_required: 'Bronze',
    feature_flag: '',
    perk_value: '{}',
    icon_url: '',
    is_active: true,
  })

  React.useEffect(() => {
    if (user && isAdmin) {
      fetchTierConfig()
    } else {
      setIsLoading(false)
    }
  }, [user, isAdmin])

  const fetchTierConfig = async () => {
    try {
      setIsLoading(true)
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        console.log('[v0] No session token available')
        return
      }

      const res = await fetch('/api/admin/tier-config', {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${session.access_token}` },
      })

      if (res.ok) {
        const data = await res.json()
        console.log('[v0] Tier config fetched:', { tiers: data.tiers, perksCount: data.perks?.length })
        setTiers(data.tiers || [])
        setPerks(data.perks || [])
      } else {
        const errorData = await res.json()
        console.error('[v0] Tier config fetch error:', errorData)
        setError(errorData.error || 'Failed to load tier configuration')
      }
    } catch (err) {
      console.error('[v0] Error fetching tier config:', err)
      setError('Failed to load tier configuration')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSaveTier = async () => {
    try {
      setError('')
      setSuccess('')
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        setError('Not authenticated')
        return
      }

      const method = editingTier ? 'PUT' : 'POST'
      const url = editingTier ? `/api/admin/tier-config?tier=${editingTier.tier}` : '/api/admin/tier-config'

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(tierFormData),
      })

      if (res.ok) {
        setSuccess(`Tier ${editingTier ? 'updated' : 'created'} successfully`)
        setShowTierForm(false)
        setEditingTier(null)
        setTierFormData({ tier: '', min_points: 0, multiplier: 1.0, celebration_message: '', icon_emoji: '⭐' })
        await fetchTierConfig()
      } else {
        const errorData = await res.json()
        setError(errorData.error || 'Failed to save tier')
      }
    } catch (err) {
      console.error('[v0] Error saving tier:', err)
      setError('Error saving tier configuration')
    }
  }

  const handleEditTier = (tier: Tier) => {
    setEditingTier(tier)
    setTierFormData(tier)
    setShowTierForm(true)
  }

  const handleDeleteTier = async (tierName: string) => {
    if (!confirm(`Delete tier ${tierName}? This cannot be undone.`)) return

    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        setError('Not authenticated')
        return
      }

      const res = await fetch(`/api/admin/tier-config?tier=${tierName}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${session.access_token}` },
      })

      if (res.ok) {
        setSuccess('Tier deleted successfully')
        await fetchTierConfig()
      } else {
        setError('Failed to delete tier')
      }
    } catch (err) {
      console.error('[v0] Error deleting tier:', err)
      setError('Error deleting tier')
    }
  }

  const handleSavePerk = async () => {
    try {
      setError('')
      setSuccess('')
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        setError('Not authenticated')
        return
      }

      // Validate required fields
      if (!perkFormData.name || !perkFormData.feature_flag) {
        setError('Perk name and feature flag are required')
        return
      }

      const perkData = {
        name: perkFormData.name,
        description: perkFormData.description,
        tier_required: perkFormData.tier_required,
        feature_flag: perkFormData.feature_flag,
        perk_value: typeof perkFormData.perk_value === 'string' ? JSON.parse(perkFormData.perk_value) : perkFormData.perk_value,
        icon_url: perkFormData.icon_url || null,
        is_active: perkFormData.is_active,
      }

      const action = editingPerk ? 'update_perk' : 'create_perk'
      if (editingPerk) {
        perkData.id = editingPerk.id
      }

      const res = await fetch('/api/admin/tier-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action,
          perk: perkData,
        }),
      })

      if (res.ok) {
        setSuccess(`Perk ${editingPerk ? 'updated' : 'created'} successfully`)
        setShowPerkForm(false)
        setEditingPerk(null)
        setPerkFormData({
          name: '',
          description: '',
          tier_required: 'Bronze',
          feature_flag: '',
          perk_value: '{}',
          icon_url: '',
          is_active: true,
        })
        await fetchTierConfig()
      } else {
        const errorData = await res.json()
        setError(errorData.error || 'Failed to save perk')
      }
    } catch (err) {
      console.error('[v0] Error saving perk:', err)
      setError('Error saving perk configuration')
    }
  }

  const handleEditPerk = (perk: Perk) => {
    setEditingPerk(perk)
    setPerkFormData({
      name: perk.name,
      description: perk.description,
      tier_required: perk.tier_required,
      feature_flag: perk.feature_flag,
      perk_value: typeof perk.perk_value === 'string' ? perk.perk_value : JSON.stringify(perk.perk_value),
      icon_url: perk.icon_url || '',
      is_active: perk.is_active,
    })
    setShowPerkForm(true)
  }

  const handleDeletePerk = async (perkId: string, perkName: string) => {
    if (!confirm(`Delete perk "${perkName}"? This cannot be undone.`)) return

    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        setError('Not authenticated')
        return
      }

      const res = await fetch('/api/admin/tier-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: 'delete_perk',
          perk: { id: perkId },
        }),
      })

      if (res.ok) {
        setSuccess('Perk deleted successfully')
        await fetchTierConfig()
      } else {
        const errorData = await res.json()
        setError(errorData.error || 'Failed to delete perk')
      }
    } catch (err) {
      console.error('[v0] Error deleting perk:', err)
      setError('Error deleting perk')
    }
  }

  if (!isAdmin) {
    return (
      <Card className="p-6">
        <div className="flex items-center gap-2 text-red-600">
          <AlertCircle className="w-5 h-5" />
          <p>Admin access required</p>
        </div>
      </Card>
    )
  }

  if (isLoading) {
    return <div className="text-center py-12">Loading tier configuration...</div>
  }

  return (
    <div className="space-y-6">
      {error && (
        <Card className="p-4 border-red-200 bg-red-50 dark:bg-red-950 border-2">
          <p className="text-red-700 dark:text-red-200">{error}</p>
        </Card>
      )}
      {success && (
        <Card className="p-4 border-green-200 bg-green-50 dark:bg-green-950 border-2">
          <p className="text-green-700 dark:text-green-200">{success}</p>
        </Card>
      )}

      {/* Tier Management */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-bold">Tier Configuration</h3>
          <button
            onClick={() => {
              setEditingTier(null)
        setTierFormData({ tier: '', min_points: 0, multiplier: 1.0, celebration_message: '', icon_emoji: '⭐' })
              setShowTierForm(!showTierForm)
            }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            {showTierForm ? 'Cancel' : 'Add Tier'}
          </button>
        </div>

        {showTierForm && (
          <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg mb-6 space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Tier Name</label>
              <input
                type="text"
                value={tierFormData.tier}
                onChange={(e) => setTierFormData({ ...tierFormData, tier: e.target.value })}
                placeholder="e.g., Silver, Gold"
                disabled={!!editingTier}
                className="w-full px-3 py-2 border rounded-lg bg-background disabled:opacity-50"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Min Points</label>
                <input
                  type="number"
                value={tierFormData.min_points}
                onChange={(e) => setTierFormData({ ...tierFormData, min_points: parseInt(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border rounded-lg bg-background"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Multiplier</label>
                <input
                  type="number"
                  value={tierFormData.multiplier}
                  onChange={(e) => setTierFormData({ ...tierFormData, multiplier: parseFloat(e.target.value) || 1.0 })}
                  step="0.1"
                  className="w-full px-3 py-2 border rounded-lg bg-background"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Icon Emoji</label>
              <input
                type="text"
                value={tierFormData.icon_emoji}
                onChange={(e) => setTierFormData({ ...tierFormData, icon_emoji: e.target.value })}
                maxLength="2"
                className="w-full px-3 py-2 border rounded-lg bg-background"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Celebration Message</label>
              <textarea
                value={tierFormData.celebration_message}
                onChange={(e) => setTierFormData({ ...tierFormData, celebration_message: e.target.value })}
                placeholder="Message shown when user reaches this tier"
                rows={2}
                className="w-full px-3 py-2 border rounded-lg bg-background"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleSaveTier}
                className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                {editingTier ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        )}

        <div className="grid gap-4">
          {tiers.length === 0 ? (
            <p className="text-muted-foreground">No tiers configured</p>
          ) : (
            tiers.map((tier) => (
              <div key={tier.tier} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                <div>
                  <h4 className="font-semibold">{tier.icon_emoji || '⭐'} {tier.tier}</h4>
                  <p className="text-sm text-muted-foreground">
                    Min Points: {(tier.min_points ?? 0).toLocaleString()} • Multiplier: {(tier.multiplier ?? 1).toFixed(1)}x
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleEditTier(tier)}
                    className="p-2 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900 rounded transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteTier(tier.tier)}
                    className="p-2 text-red-600 hover:bg-red-100 dark:hover:bg-red-900 rounded transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Perks Management */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-bold">Tier Perks</h3>
          <button
            onClick={() => {
              setEditingPerk(null)
              setPerkFormData({
                name: '',
                description: '',
                tier_required: 'Bronze',
                feature_flag: '',
                perk_value: '{}',
                icon_url: '',
                is_active: true,
              })
              setShowPerkForm(!showPerkForm)
            }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            {showPerkForm ? 'Cancel' : '+ Add Perk'}
          </button>
        </div>

        {showPerkForm && (
          <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg mb-6 space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Perk Name</label>
              <input
                type="text"
                value={perkFormData.name}
                onChange={(e) => setPerkFormData({ ...perkFormData, name: e.target.value })}
                placeholder="e.g., Silver Boost, Gold VIP"
                className="w-full px-3 py-2 border rounded-lg bg-background"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Description</label>
              <textarea
                value={perkFormData.description}
                onChange={(e) => setPerkFormData({ ...perkFormData, description: e.target.value })}
                placeholder="What does this perk do?"
                rows={2}
                className="w-full px-3 py-2 border rounded-lg bg-background"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Tier Required</label>
                <select
                  value={perkFormData.tier_required}
                  onChange={(e) => setPerkFormData({ ...perkFormData, tier_required: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg bg-background"
                >
                  {tiers.map(tier => (
                    <option key={tier.tier} value={tier.tier}>{tier.tier}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Feature Flag</label>
                <input
                  type="text"
                  value={perkFormData.feature_flag}
                  onChange={(e) => setPerkFormData({ ...perkFormData, feature_flag: e.target.value })}
                  placeholder="e.g., tier_silver_boost"
                  className="w-full px-3 py-2 border rounded-lg bg-background"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Perk Value (JSON)</label>
              <textarea
                value={perkFormData.perk_value}
                onChange={(e) => setPerkFormData({ ...perkFormData, perk_value: e.target.value })}
                placeholder={'{"multiplier": 1.1, "bonus_description": "Earn 10% more"}'}
                rows={3}
                className="w-full px-3 py-2 border rounded-lg bg-background font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Icon URL</label>
              <input
                type="text"
                value={perkFormData.icon_url}
                onChange={(e) => setPerkFormData({ ...perkFormData, icon_url: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 border rounded-lg bg-background"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is_active"
                checked={perkFormData.is_active}
                onChange={(e) => setPerkFormData({ ...perkFormData, is_active: e.target.checked })}
                className="w-4 h-4 rounded border-gray-300"
              />
              <label htmlFor="is_active" className="text-sm font-medium">Active</label>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleSavePerk}
                className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                {editingPerk ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        )}

        <div className="grid gap-4">
          {perks.length === 0 ? (
            <p className="text-muted-foreground">No perks configured</p>
          ) : (
            perks.map((perk) => (
              <div key={perk.id} className="flex items-start justify-between p-4 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                <div className="flex-1">
                  <h4 className="font-semibold">{perk.name}</h4>
                  <p className="text-sm text-muted-foreground">{perk.description}</p>
                  <div className="flex gap-2 mt-2">
                    <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded">
                      {perk.tier_required} Tier
                    </span>
                    <span className={`text-xs px-2 py-1 rounded ${perk.is_active ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200' : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200'}`}>
                      {perk.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleEditPerk(perk)}
                    className="p-2 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900 rounded transition-colors"
                    title="Edit perk"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeletePerk(perk.id, perk.name)}
                    className="p-2 text-red-600 hover:bg-red-100 dark:hover:bg-red-900 rounded transition-colors"
                    title="Delete perk"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  )
}
