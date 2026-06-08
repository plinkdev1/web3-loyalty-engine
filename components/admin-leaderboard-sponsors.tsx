'use client'

import React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Plus, Edit2, Trash2 } from 'lucide-react'
import { useState, useEffect } from 'react'

interface Sponsor {
  id: string
  sponsor_name: string
  banner_url: string
  banner_color: string
  sponsor_tier: string
  is_featured: boolean
  click_through_url: string
  created_at: string
  impressions: number
  clicks: number
}

export function AdminLeaderboardSponsors() {
  const [sponsors, setSponsors] = useState<Sponsor[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    sponsor_name: '',
    banner_url: '',
    banner_color: '#3b82f6',
    sponsor_tier: 'gold',
    click_through_url: '',
    is_featured: false,
  })
  const [stats, setStats] = useState({
    totalSponsors: 0,
    activeSponsors: 0,
    totalImpressions: 0,
    totalClicks: 0,
    averageCTR: 0,
  })

  useEffect(() => {
    fetchSponsors()
  }, [])

  const fetchSponsors = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const res = await fetch('/api/admin/leaderboards/sponsors', {
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      })

      if (res.ok) {
        const data = await res.json()
        setSponsors(data.sponsors || [])
        
        const totalImpressions = data.sponsors?.reduce((sum: number, s: Sponsor) => sum + s.impressions, 0) || 0
        const totalClicks = data.sponsors?.reduce((sum: number, s: Sponsor) => sum + s.clicks, 0) || 0
        const stats = {
          totalSponsors: data.sponsors?.length || 0,
          activeSponsors: data.sponsors?.filter((s: Sponsor) => s.sponsor_tier).length || 0,
          totalImpressions,
          totalClicks,
          averageCTR: totalImpressions > 0 ? Math.round((totalClicks / totalImpressions) * 100) : 0,
        }
        setStats(stats)
      }
    } catch (error) {
      console.error('[v0] Failed to fetch sponsors:', error)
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
      const res = await fetch(`/api/admin/leaderboards/sponsors${editingId ? `/${editingId}` : ''}`, {
        method,
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      if (res.ok) {
        setFormData({
          sponsor_name: '',
          banner_url: '',
          banner_color: '#3b82f6',
          sponsor_tier: 'gold',
          click_through_url: '',
          is_featured: false,
        })
        setEditingId(null)
        setShowCreateForm(false)
        fetchSponsors()
      }
    } catch (error) {
      console.error('[v0] Failed to save sponsor:', error)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this sponsor?')) return
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const res = await fetch(`/api/admin/leaderboards/sponsors/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      })

      if (res.ok) {
        fetchSponsors()
      }
    } catch (error) {
      console.error('[v0] Failed to delete sponsor:', error)
    }
  }

  if (loading) {
    return <Card className="p-6"><p className="text-muted-foreground">Loading sponsors...</p></Card>
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-5 gap-4">
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Total Sponsors</p>
          <p className="text-2xl font-bold">{stats.totalSponsors}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Active</p>
          <p className="text-2xl font-bold text-green-600">{stats.activeSponsors}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Impressions</p>
          <p className="text-2xl font-bold text-blue-600">{stats.totalImpressions.toLocaleString()}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Clicks</p>
          <p className="text-2xl font-bold text-purple-600">{stats.totalClicks.toLocaleString()}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Avg CTR</p>
          <p className="text-2xl font-bold text-orange-600">{stats.averageCTR}%</p>
        </Card>
      </div>

      {/* Header */}
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Leaderboard Sponsors</h2>
        <Button onClick={() => { setShowCreateForm(!showCreateForm); setEditingId(null); }}>
          <Plus className="w-4 h-4 mr-2" /> Add Sponsor
        </Button>
      </div>

      {/* Create/Edit Form */}
      {showCreateForm && (
        <Card className="p-6 border-primary/50">
          <form onSubmit={handleCreateOrUpdate} className="space-y-4">
            <div>
              <label className="text-sm font-medium">Sponsor Name</label>
              <input
                type="text"
                value={formData.sponsor_name}
                onChange={(e) => setFormData({ ...formData, sponsor_name: e.target.value })}
                className="w-full px-3 py-2 border rounded-md bg-background"
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium">Banner URL</label>
              <input
                type="url"
                value={formData.banner_url}
                onChange={(e) => setFormData({ ...formData, banner_url: e.target.value })}
                className="w-full px-3 py-2 border rounded-md bg-background"
                placeholder="https://..."
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Banner Color</label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={formData.banner_color}
                    onChange={(e) => setFormData({ ...formData, banner_color: e.target.value })}
                    className="w-12 h-10 border rounded-md cursor-pointer"
                  />
                  <input
                    type="text"
                    value={formData.banner_color}
                    onChange={(e) => setFormData({ ...formData, banner_color: e.target.value })}
                    className="flex-1 px-3 py-2 border rounded-md bg-background"
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">Sponsor Tier</label>
                <select
                  value={formData.sponsor_tier}
                  onChange={(e) => setFormData({ ...formData, sponsor_tier: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                >
                  <option>silver</option>
                  <option>gold</option>
                  <option>platinum</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Click Through URL</label>
              <input
                type="url"
                value={formData.click_through_url}
                onChange={(e) => setFormData({ ...formData, click_through_url: e.target.value })}
                className="w-full px-3 py-2 border rounded-md bg-background"
                placeholder="https://..."
                required
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="flex-1">{editingId ? 'Update' : 'Create'} Sponsor</Button>
              <Button type="button" variant="outline" onClick={() => { setShowCreateForm(false); setEditingId(null); }}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Sponsors List */}
      <div className="space-y-3">
        {sponsors.map((sponsor) => (
          <Card key={sponsor.id} className="p-4 flex justify-between items-start">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <div
                  className="w-8 h-8 rounded"
                  style={{ backgroundColor: sponsor.banner_color }}
                />
                <h3 className="font-semibold">{sponsor.sponsor_name}</h3>
                <span className="text-xs px-2 py-1 bg-primary/10 text-primary rounded-full">{sponsor.sponsor_tier}</span>
                {sponsor.is_featured && <span className="text-xs px-2 py-1 bg-yellow-500/10 text-yellow-700 rounded-full">Featured</span>}
              </div>
              <p className="text-sm text-muted-foreground mb-2 truncate">{sponsor.banner_url}</p>
              <div className="flex gap-4 text-xs">
                <span>Impressions: {sponsor.impressions.toLocaleString()}</span>
                <span>Clicks: {sponsor.clicks.toLocaleString()}</span>
                <span>CTR: {sponsor.impressions > 0 ? Math.round((sponsor.clicks / sponsor.impressions) * 100) : 0}%</span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEditingId(sponsor.id)
                  setFormData({
                    sponsor_name: sponsor.sponsor_name,
                    banner_url: sponsor.banner_url,
                    banner_color: sponsor.banner_color,
                    sponsor_tier: sponsor.sponsor_tier,
                    click_through_url: sponsor.click_through_url,
                    is_featured: sponsor.is_featured,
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
                onClick={() => handleDelete(sponsor.id)}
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
