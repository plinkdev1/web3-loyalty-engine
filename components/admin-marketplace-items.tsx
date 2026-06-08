'use client'

import React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Plus, Edit2, Trash2, AlertCircle } from 'lucide-react'
import { useState, useEffect } from 'react'

interface MarketplaceItem {
  id: string
  name: string
  description: string
  category: string
  cost_points: number
  stock_available: number
  stock_total: number
  tier_requirement: string
  is_active: boolean
  redemptions_count: number
  created_at: string
}

export function AdminMarketplaceItems() {
  const [items, setItems] = useState<MarketplaceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: 'digital',
    cost_points: 100,
    stock_total: 100,
    tier_requirement: 'free',
    is_active: true,
  })
  const [stats, setStats] = useState({
    totalItems: 0,
    activeItems: 0,
    totalRedemptions: 0,
    averageCost: 0,
  })

  useEffect(() => {
    fetchItems()
  }, [])

  const fetchItems = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const res = await fetch('/api/admin/marketplace/items', {
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      })

      if (res.ok) {
        const data = await res.json()
        setItems(data.items || [])
        // Calculate stats
        const stats = {
          totalItems: data.items?.length || 0,
          activeItems: data.items?.filter((i: MarketplaceItem) => i.is_active).length || 0,
          totalRedemptions: data.items?.reduce((sum: number, i: MarketplaceItem) => sum + i.redemptions_count, 0) || 0,
          averageCost: data.items?.length ? Math.round(data.items.reduce((sum: number, i: MarketplaceItem) => sum + i.cost_points, 0) / data.items.length) : 0,
        }
        setStats(stats)
      }
    } catch (error) {
      console.error('[v0] Failed to fetch marketplace items:', error)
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

      const method = editingId ? 'PUT' : 'POST'
      const res = await fetch(`/api/admin/marketplace/items${editingId ? `/${editingId}` : ''}`, {
        method,
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      if (res.ok) {
        setFormData({
          name: '',
          description: '',
          category: 'digital',
          cost_points: 100,
          stock_total: 100,
          tier_requirement: 'free',
          is_active: true,
        })
        setEditingId(null)
        setShowCreateForm(false)
        fetchItems()
      }
    } catch (error) {
      console.error('[v0] Failed to save item:', error)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this marketplace item?')) return
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const res = await fetch(`/api/admin/marketplace/items/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      })

      if (res.ok) {
        fetchItems()
      }
    } catch (error) {
      console.error('[v0] Failed to delete item:', error)
    }
  }

  if (loading) {
    return <Card className="p-6"><p className="text-muted-foreground">Loading marketplace items...</p></Card>
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Total Items</p>
          <p className="text-2xl font-bold">{stats.totalItems}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Active Items</p>
          <p className="text-2xl font-bold text-green-600">{stats.activeItems}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Total Redemptions</p>
          <p className="text-2xl font-bold text-blue-600">{stats.totalRedemptions}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Avg Cost</p>
          <p className="text-2xl font-bold text-purple-600">{stats.averageCost}</p>
        </Card>
      </div>

      {/* Header */}
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Marketplace Items</h2>
        <Button onClick={() => { setShowCreateForm(!showCreateForm); setEditingId(null); }}>
          <Plus className="w-4 h-4 mr-2" /> Add Item
        </Button>
      </div>

      {/* Create/Edit Form */}
      {showCreateForm && (
        <Card className="p-6 border-primary/50">
          <form onSubmit={handleCreateOrUpdate} className="space-y-4">
            <div>
              <label className="text-sm font-medium">Item Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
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
                rows={3}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Category</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                >
                  <option>digital</option>
                  <option>physical</option>
                  <option>service</option>
                  <option>nft</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Cost (Points)</label>
                <input
                  type="number"
                  value={formData.cost_points}
                  onChange={(e) => setFormData({ ...formData, cost_points: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                  min="1"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Stock Available</label>
                <input
                  type="number"
                  value={formData.stock_total}
                  onChange={(e) => setFormData({ ...formData, stock_total: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                  min="0"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Tier Requirement</label>
                <select
                  value={formData.tier_requirement}
                  onChange={(e) => setFormData({ ...formData, tier_requirement: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                >
                  <option>free</option>
                  <option>pro</option>
                  <option>pro_plus</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="flex-1">{editingId ? 'Update' : 'Create'} Item</Button>
              <Button type="button" variant="outline" onClick={() => { setShowCreateForm(false); setEditingId(null); }}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Items List */}
      <div className="space-y-3">
        {items.map((item) => (
          <Card key={item.id} className="p-4 flex justify-between items-start">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="font-semibold">{item.name}</h3>
                {!item.is_active && <AlertCircle className="w-4 h-4 text-yellow-600" />}
              </div>
              <p className="text-sm text-muted-foreground mb-2">{item.description}</p>
              <div className="flex gap-4 text-xs">
                <span>Cost: {item.cost_points} points</span>
                <span>Stock: {item.stock_available}/{item.stock_total}</span>
                <span>Tier: {item.tier_requirement}</span>
                <span>Redeemed: {item.redemptions_count}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEditingId(item.id)
                  setFormData({
                    name: item.name,
                    description: item.description,
                    category: item.category,
                    cost_points: item.cost_points,
                    stock_total: item.stock_total,
                    tier_requirement: item.tier_requirement,
                    is_active: item.is_active,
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
                onClick={() => handleDelete(item.id)}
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
