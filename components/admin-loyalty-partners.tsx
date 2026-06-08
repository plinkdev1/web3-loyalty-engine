'use client'

import React from 'react'
import { Card } from '@/components/ui/card'
import { Plus, Edit2, Power, PowerOff, Copy, Check } from 'lucide-react'

interface Partner {
  id: string
  partner_name: string
  is_active: boolean
  rate_limit_per_minute: number
  created_at: string
  total_transactions: number
  total_points_awarded: number
}

export function AdminLoyaltyPartners() {
  const [partners, setPartners] = React.useState<Partner[]>([])
  const [loading, setLoading] = React.useState(true)
  const [showCreateForm, setShowCreateForm] = React.useState(false)
  const [formData, setFormData] = React.useState({
    partner_name: '',
    rate_limit_per_minute: 60,
    webhook_url: '',
    metadata: { description: '', website: '' }
  })
  const [newCredentials, setNewCredentials] = React.useState<{
    partner_key: string
    api_secret: string
  } | null>(null)
  const [copied, setCopied] = React.useState<string>('')

  React.useEffect(() => {
    fetchPartners()
  }, [])

  const fetchPartners = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) return

      const res = await fetch('/api/admin/loyalty/partners', {
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      })

      if (res.ok) {
        const data = await res.json()
        setPartners(data.partners || [])
      }
    } catch (error) {
      console.error('[v0] Failed to fetch partners:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) return

      const res = await fetch('/api/admin/loyalty/partners', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      })

      if (res.ok) {
        const data = await res.json()
        setNewCredentials({
          partner_key: data.partner_key,
          api_secret: data.api_secret
        })
        fetchPartners()
        setFormData({
          partner_name: '',
          rate_limit_per_minute: 60,
          webhook_url: '',
          metadata: { description: '', website: '' }
        })
      }
    } catch (error) {
      console.error('[v0] Failed to create partner:', error)
    }
  }

  const handleToggleActive = async (partnerId: string, currentStatus: boolean) => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) return

      const res = await fetch(`/api/admin/loyalty/partners/${partnerId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ is_active: !currentStatus })
      })

      if (res.ok) {
        fetchPartners()
      }
    } catch (error) {
      console.error('[v0] Failed to toggle partner:', error)
    }
  }

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    setCopied(label)
    setTimeout(() => setCopied(''), 2000)
  }

  if (loading) {
    return <Card className="p-6"><p>Loading partners...</p></Card>
  }

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-xl font-bold">Loyalty API Partners</h3>
          <p className="text-sm text-muted-foreground">Manage external partner integrations</p>
        </div>
        <button
          onClick={() => {
            setShowCreateForm(!showCreateForm)
            setNewCredentials(null)
          }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Partner
        </button>
      </div>

      {/* Create Partner Form */}
      {showCreateForm && (
        <Card className="p-4 mb-6 bg-gray-50 dark:bg-gray-900">
          {newCredentials ? (
            <div className="space-y-4">
              <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                <p className="text-sm font-semibold text-yellow-800 dark:text-yellow-200 mb-2">
                  ⚠️ Save these credentials - they won't be shown again!
                </p>
                <div className="space-y-2">
                  <div>
                    <label className="text-xs font-medium text-yellow-700 dark:text-yellow-300">Partner Key (Public)</label>
                    <div className="flex gap-2 mt-1">
                      <code className="flex-1 px-3 py-2 bg-white dark:bg-gray-800 rounded text-xs font-mono">
                        {newCredentials.partner_key}
                      </code>
                      <button
                        onClick={() => copyToClipboard(newCredentials.partner_key, 'key')}
                        className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded"
                      >
                        {copied === 'key' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-yellow-700 dark:text-yellow-300">API Secret (Keep Secure)</label>
                    <div className="flex gap-2 mt-1">
                      <code className="flex-1 px-3 py-2 bg-white dark:bg-gray-800 rounded text-xs font-mono">
                        {newCredentials.api_secret}
                      </code>
                      <button
                        onClick={() => copyToClipboard(newCredentials.api_secret, 'secret')}
                        className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded"
                      >
                        {copied === 'secret' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setNewCredentials(null)
                  setShowCreateForm(false)
                }}
                className="w-full px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleCreatePartner} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Partner Name</label>
                <input
                  type="text"
                  value={formData.partner_name}
                  onChange={(e) => setFormData({ ...formData, partner_name: e.target.value })}
                  placeholder="e.g., Atlas, Project2"
                  required
                  className="w-full px-3 py-2 border rounded-lg bg-background"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Rate Limit (per minute)</label>
                  <input
                    type="number"
                    value={formData.rate_limit_per_minute}
                    onChange={(e) => setFormData({ ...formData, rate_limit_per_minute: parseInt(e.target.value) })}
                    min="1"
                    max="1000"
                    className="w-full px-3 py-2 border rounded-lg bg-background"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Webhook URL (Optional)</label>
                  <input
                    type="url"
                    value={formData.webhook_url}
                    onChange={(e) => setFormData({ ...formData, webhook_url: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 border rounded-lg bg-background"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium"
                >
                  Create Partner
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </Card>
      )}

      {/* Partners List */}
      <div className="space-y-4">
        {partners.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">No partners yet. Create one to get started.</p>
        ) : (
          partners.map((partner) => (
            <div
              key={partner.id}
              className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors"
            >
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <h4 className="font-semibold text-lg">{partner.partner_name}</h4>
                  <span className={`text-xs px-2 py-1 rounded ${
                    partner.is_active 
                      ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200' 
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200'
                  }`}>
                    {partner.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="flex gap-4 mt-2 text-sm text-muted-foreground">
                  <span>Rate Limit: {partner.rate_limit_per_minute}/min</span>
                  <span>Transactions: {partner.total_transactions.toLocaleString()}</span>
                  <span>Points Awarded: {partner.total_points_awarded.toLocaleString()}</span>
                  <span>Created: {new Date(partner.created_at).toLocaleDateString()}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleToggleActive(partner.id, partner.is_active)}
                  className={`p-2 rounded transition-colors ${
                    partner.is_active
                      ? 'text-red-600 hover:bg-red-100 dark:hover:bg-red-900'
                      : 'text-green-600 hover:bg-green-100 dark:hover:bg-green-900'
                  }`}
                  title={partner.is_active ? 'Deactivate' : 'Activate'}
                >
                  {partner.is_active ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  )
}
