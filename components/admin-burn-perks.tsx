'use client'

import React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Plus, Edit2, Trash2, Flame } from 'lucide-react'
import { useState, useEffect } from 'react'

interface BurnPerk {
  id: string
  perk_name: string
  description: string
  burn_cost: number
  category: string
  rarity: string
  unlock_count: number
  is_active: boolean
  created_at: string
}

export function AdminBurnPerks() {
  const [perks, setPerks] = useState<BurnPerk[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    perk_name: '',
    description: '',
    burn_cost: 50,
    category: 'cosmetic',
    rarity: 'common',
    is_active: true,
  })
  const [stats, setStats] = useState({
    totalPerks: 0,
    activePerks: 0,
    totalUnlocks: 0,
    totalBurned: 0,
    averageCost: 0,
  })

  useEffect(() => {
    fetchPerks()
  }, [])

  const fetchPerks = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const res = await fetch('/api/burn/perks', {
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      })

      if (res.ok) {
        const data = await res.json()
        setPerks(data.perks || [])
        
        const totalUnlocks = data.perks?.reduce((sum: number, p: BurnPerk) => sum + p.unlock_count, 0) || 0
        const totalBurned = data.perks?.reduce((sum: number, p: BurnPerk) => sum + (p.burn_cost * p.unlock_count), 0) || 0
        const stats = {
          totalPerks: data.perks?.length || 0,
          activePerks: data.perks?.filter((p: BurnPerk) => p.is_active).length || 0,
          totalUnlocks,
          totalBurned,
          averageCost: data.perks?.length ? Math.round(data.perks.reduce((sum: number, p: BurnPerk) => sum + p.burn_cost, 0) / data.perks.length) : 0,
        }
        setStats(stats)
      }
    } catch (error) {
      console.error('[v0] Failed to fetch burn perks:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const res = await fetch(editingId ? `/api/admin/burn/perks/${editingId}` : '/api/burn/perks', {
        method: editingId ? 'PUT' : 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      if (res.ok) {
        setFormData({
          perk_name: '',
          description: '',
          burn_cost: 50,
          category: 'cosmetic',
          rarity: 'common',
          is_active: true,
        })
        setEditingId(null)
        setShowCreateForm(false)
        fetchPerks()
      }
    } catch (error) {
      console.error('[v0] Failed to save perk:', error)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this perk?')) return
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const res = await fetch(`/api/admin/burn/perks/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      })

      if (res.ok) {
        fetchPerks()
      }
    } catch (error) {
      console.error('[v0] Failed to delete perk:', error)
    }
  }

  const getRarityColor = (rarity: string) => {
    const colors: Record<string, string> = {
      common: 'bg-gray-500',
      uncommon: 'bg-green-500',
      rare: 'bg-blue-500',
      epic: 'bg-purple-500',
      legendary: 'bg-orange-500',
    }
    return colors[rarity] || 'bg-gray-500'
  }

  if (loading) {
    return <Card className="p-6"><p className="text-muted-foreground">Loading burn perks...</p></Card>
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-5 gap-4">
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Total Perks</p>
          <p className="text-2xl font-bold">{stats.totalPerks}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Active</p>
          <p className="text-2xl font-bold text-green-600">{stats.activePerks}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Total Unlocks</p>
          <p className="text-2xl font-bold text-blue-600">{stats.totalUnlocks.toLocaleString()}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Total Burned</p>
          <p className="text-2xl font-bold text-red-600">{stats.totalBurned.toLocaleString()}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Avg Cost</p>
          <p className="text-2xl font-bold text-orange-600">{stats.averageCost}</p>
        </Card>
      </div>

      {/* Header */}
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Flame className="w-6 h-6 text-orange-500" /> Burn Perks
        </h2>
        <Button onClick={() => { setShowCreateForm(!showCreateForm); setEditingId(null); }}>
          <Plus className="w-4 h-4 mr-2" /> Add Perk
        </Button>
      </div>

      {/* Create/Edit Form */}
      {showCreateForm && (
        <Card className="p-6 border-orange-500/50 bg-orange-50/50 dark:bg-orange-950/10">
          <form onSubmit={handleCreateOrUpdate} className="space-y-4">
            <div>
              <label className="text-sm font-medium">Perk Name</label>
              <input
                type="text"
                value={formData.perk_name}
                onChange={(e) => setFormData({ ...formData, perk_name: e.target.value })}
                className="w-full px-3 py-2 border rounded-md bg-background"
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 border rounded-md bg-background"
                rows={2}
                required
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium">Burn Cost (Points)</label>
                <input
                  type="number"
                  value={formData.burn_cost}
                  onChange={(e) => setFormData({ ...formData, burn_cost: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                  min="1"
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium">Category</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                >
                  <option>cosmetic</option>
                  <option>utility</option>
                  <option>boost</option>
                  <option>exclusive</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Rarity</label>
                <select
                  value={formData.rarity}
                  onChange={(e) => setFormData({ ...formData, rarity: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                >
                  <option>common</option>
                  <option>uncommon</option>
                  <option>rare</option>
                  <option>epic</option>
                  <option>legendary</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="flex-1">{editingId ? 'Update' : 'Create'} Perk</Button>
              <Button type="button" variant="outline" onClick={() => { setShowCreateForm(false); setEditingId(null); }}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Perks List */}
      <div className="space-y-3">
        {perks.map((perk) => (
          <Card key={perk.id} className="p-4 flex justify-between items-start">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-8 h-8 rounded-lg ${getRarityColor(perk.rarity)}`} />
                <h3 className="font-semibold">{perk.perk_name}</h3>
                <span className="text-xs px-2 py-1 bg-primary/10 text-primary rounded-full uppercase">{perk.rarity}</span>
              </div>
              <p className="text-sm text-muted-foreground mb-2">{perk.description}</p>
              <div className="flex gap-4 text-xs">
                <span>Burn Cost: {perk.burn_cost} points</span>
                <span>Category: {perk.category}</span>
                <span>Unlocked: {perk.unlock_count} times</span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEditingId(perk.id)
                  setFormData({
                    perk_name: perk.perk_name,
                    description: perk.description,
                    burn_cost: perk.burn_cost,
                    category: perk.category,
                    rarity: perk.rarity,
                    is_active: perk.is_active,
                  })
                  setShowCreateForm(true)
                }}
              >
                <Edit2 className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive"
                onClick={() => handleDelete(perk.id)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
