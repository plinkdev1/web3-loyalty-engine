'use client'

import { DashboardStats } from '@/components/dashboard-stats'
import { TestPanel } from '@/components/test-panel'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth, useIsAdmin, useIsPartner } from '@/context/auth-context'
import { Card } from '@/components/ui/card'
import { AlertCircle, Copy, Share2, Twitter, MessageCircle, Mail, Linkedin, Facebook } from 'lucide-react'
import React from 'react'
import { TierProgressionPanel } from '@/components/tier-progression'
import { AdminTierConfigPanel } from '@/components/admin-tier-config'
import { TierDocumentation } from '@/components/tier-documentation'
import { ConvertPanel } from '@/components/convert-panel'
import { AdminConversionStats } from '@/components/admin-conversion-stats'
import { ConvertDocumentation } from '@/components/convert-documentation'
import { AdminLoyaltyPartners } from '@/components/admin-loyalty-partners'
import { RedemptionPanel } from '@/components/redemption-panel'
import { WhiteLabelPanel } from '@/components/white-label-panel'
import { StakingPanel } from '@/components/staking-panel'
import { MarketplacePanel } from '@/components/marketplace-panel'
import { LeaderboardPanel } from '@/components/leaderboard-panel'
import { BurnPanel } from '@/components/burn-panel'
import { AdminMarketplaceItems } from '@/components/admin-marketplace-items'
import { AdminLeaderboardSponsors } from '@/components/admin-leaderboard-sponsors'
import { AdminBurnPerks } from '@/components/admin-burn-perks'

export default function Page() {
  const { isLoading, user } = useAuth()
  const isAdmin = useIsAdmin()
  const isPartner = useIsPartner()
  const [userSubscriptionTier, setUserSubscriptionTier] = React.useState<string>('free')
  const [isLoadingSubscription, setIsLoadingSubscription] = React.useState(true)

  React.useEffect(() => {
    if (user?.id) {
      fetchUserSubscription()
    }
  }, [user?.id])

  const fetchUserSubscription = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        setUserSubscriptionTier('free')
        setIsLoadingSubscription(false)
        return
      }

      const res = await fetch('/api/subscription/status', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
      })

      if (res.ok) {
        const data = await res.json()
        setUserSubscriptionTier(data.tier || 'free')
      } else {
        setUserSubscriptionTier('free')
      }
    } catch {
      setUserSubscriptionTier('free')
    } finally {
      setIsLoadingSubscription(false)
    }
  }

  const canAccessAnalytics = userSubscriptionTier === 'pro' || userSubscriptionTier === 'pro_plus'

  if (isLoading) {
    return (
      <main className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center h-96">
            <p className="text-muted-foreground">Loading...</p>
          </div>
        </div>
      </main>
  )
}

// Quest Management Panel - Admin can create/edit/delete quests
function QuestManagementPanel() {
  const { user } = useAuth()
  const [projects, setProjects] = React.useState<any[]>([])
  const [selectedProject, setSelectedProject] = React.useState<string | null>(null)
  const [quests, setQuests] = React.useState<any[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [showForm, setShowForm] = React.useState(false)
  const [editingQuestId, setEditingQuestId] = React.useState<string | null>(null)
  const [formData, setFormData] = React.useState({ title: '', description: '', points: 50, requiredAction: 'task_completion', actionParam: '{}', status: 'active' })
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [error, setError] = React.useState('')
  const [success, setSuccess] = React.useState('')

  React.useEffect(() => {
    if (user) {
      fetchProjects()
    } else {
      setIsLoading(false)
    }
  }, [user])

  React.useEffect(() => {
    if (selectedProject && user) {
      fetchQuests(selectedProject)
    }
  }, [selectedProject, user])

  const fetchProjects = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) return

      const res = await fetch('/api/projects/list', {
        headers: { 'Authorization': `Bearer ${session.access_token}` },
      })

      if (res.ok) {
        const data = await res.json()
        setProjects(data.projects || [])
        // Auto-select first project
        if (data.projects && data.projects.length > 0) {
          setSelectedProject(data.projects[0].id)
        }
      }
    } catch (err) {
      console.error('[v0] Error fetching projects:', err)
    } finally {
      setIsLoading(false)
    }
  }

  const fetchQuests = async (projectId: string) => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) return

      const res = await fetch(`/api/admin/quests?project_id=${projectId}`, {
        headers: { 'Authorization': `Bearer ${session.access_token}` },
      })

      if (res.ok) {
        const data = await res.json()
        setQuests(data.quests || [])
      }
    } catch (err) {
      console.error('[v0] Error fetching quests:', err)
    }
  }

  const handleSaveQuest = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setError('')
    setSuccess('')

    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token || !selectedProject) {
        setError('Not authenticated or no project selected')
        return
      }

      const url = editingQuestId 
        ? `/api/admin/quests/${editingQuestId}`
        : '/api/admin/quests'

      const method = editingQuestId ? 'PUT' : 'POST'

      const body = {
        ...(editingQuestId ? {} : { projectId: selectedProject }),
        title: formData.title,
        description: formData.description,
        points: parseInt(formData.points.toString()),
        requiredAction: formData.requiredAction,
        actionParam: formData.actionParam ? JSON.parse(formData.actionParam) : {},
        status: formData.status,
      }

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(body),
      })

      if (res.ok) {
        const data = await res.json()
        setSuccess(editingQuestId ? 'Quest updated successfully!' : 'Quest created successfully!')
        setFormData({ title: '', description: '', points: 50, requiredAction: 'task_completion', actionParam: '{}', status: 'active' })
        setShowForm(false)
        setEditingQuestId(null)
        await fetchQuests(selectedProject)
      } else {
        const errorData = await res.json()
        setError(errorData.error || 'Failed to save quest')
      }
    } catch (err) {
      console.error('[v0] Error saving quest:', err)
      setError('Error saving quest')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEditQuest = (quest: any) => {
    setFormData({
      title: quest.title,
      description: quest.description || '',
      points: quest.points,
      requiredAction: quest.required_action,
      actionParam: JSON.stringify(quest.action_param || {}),
      status: quest.status,
    })
    setEditingQuestId(quest.id)
    setShowForm(true)
  }

  const handleDeleteQuest = async (questId: string) => {
    if (!confirm('Are you sure you want to delete this quest?')) return

    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token || !selectedProject) return

      const res = await fetch(`/api/admin/quests/${questId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${session.access_token}` },
      })

      if (res.ok) {
        setSuccess('Quest deleted successfully!')
        await fetchQuests(selectedProject)
      } else {
        setError('Failed to delete quest')
      }
    } catch (err) {
      console.error('[v0] Error deleting quest:', err)
      setError('Error deleting quest')
    }
  }

  if (isLoading) {
    return <div className="text-center py-12">Loading...</div>
  }

  if (!selectedProject) {
    return <div className="text-center py-12 text-muted-foreground">No projects available</div>
  }

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Quest Management</h2>
        <button
          onClick={() => {
            setShowForm(!showForm)
            setEditingQuestId(null)
            setFormData({ title: '', description: '', points: 50, requiredAction: 'task_completion', actionParam: '{}', status: 'active' })
          }}
          className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
        >
          {showForm && !editingQuestId ? 'Cancel' : 'Create Quest'}
        </button>
      </div>

      <div className="mb-6">
        <label className="block text-sm font-medium mb-2">Select Project</label>
        <select
          value={selectedProject || ''}
          onChange={(e) => setSelectedProject(e.target.value)}
          className="w-full px-3 py-2 border rounded-lg bg-background"
        >
          {projects.map(p => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {error && <p className="text-sm text-red-600 mb-4 p-3 bg-red-50 dark:bg-red-950 rounded">{error}</p>}
      {success && <p className="text-sm text-green-600 mb-4 p-3 bg-green-50 dark:bg-green-950 rounded">{success}</p>}

      {showForm && (
        <form onSubmit={handleSaveQuest} className="mb-6 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Quest Title *</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g., Complete Profile"
              required
              className="w-full px-3 py-2 border rounded-lg bg-background"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Quest description"
              rows={2}
              className="w-full px-3 py-2 border rounded-lg bg-background"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Points *</label>
              <input
                type="number"
                value={formData.points}
                onChange={(e) => setFormData({ ...formData, points: parseInt(e.target.value) || 50 })}
                min="1"
                max="10000"
                required
                className="w-full px-3 py-2 border rounded-lg bg-background"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg bg-background"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Required Action *</label>
            <select
              value={formData.requiredAction}
              onChange={(e) => setFormData({ ...formData, requiredAction: e.target.value })}
              required
              className="w-full px-3 py-2 border rounded-lg bg-background"
            >
              <option value="task_completion">Task Completion</option>
              <option value="referral">Referral</option>
              <option value="survey">Survey</option>
              <option value="galxe_quest">Galxe Quest</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Action Parameters (JSON)</label>
            <textarea
              value={formData.actionParam}
              onChange={(e) => setFormData({ ...formData, actionParam: e.target.value })}
              placeholder='{"key": "value"}'
              rows={2}
              className="w-full px-3 py-2 border rounded-lg bg-background font-mono text-xs"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white rounded-lg font-medium transition-colors"
            >
              {isSubmitting ? 'Saving...' : editingQuestId ? 'Update Quest' : 'Create Quest'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false)
                setEditingQuestId(null)
                setFormData({ title: '', description: '', points: 50, requiredAction: 'task_completion', actionParam: '{}', status: 'active' })
              }}
              className="px-4 py-2 bg-gray-300 hover:bg-gray-400 text-black rounded-lg font-medium transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Quests ({quests.length})</h3>
        {quests.length === 0 ? (
          <p className="text-muted-foreground">No quests created yet. Create one to get started!</p>
        ) : (
          <div className="grid gap-3">
            {quests.map(quest => (
              <Card key={quest.id} className="p-4 border-l-4 border-l-green-500">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="font-semibold">{quest.title}</h4>
                    {quest.description && <p className="text-sm text-muted-foreground mt-1">{quest.description}</p>}
                    <div className="flex gap-3 mt-2 flex-wrap">
                      <span className="text-xs bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200 px-2 py-1 rounded">
                        {quest.points} pts
                      </span>
                      <span className="text-xs bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 px-2 py-1 rounded">
                        {quest.required_action}
                      </span>
                      <span className={`text-xs px-2 py-1 rounded ${quest.status === 'active' ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200' : 'bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200'}`}>
                        {quest.status}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleEditQuest(quest)}
                      className="px-3 py-1 text-sm bg-blue-500 hover:bg-blue-600 text-white rounded transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteQuest(quest.id)}
                      className="px-3 py-1 text-sm bg-red-500 hover:bg-red-600 text-white rounded transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </Card>
    )
  }

  // Galxe Settings Panel - Admin can configure Galxe integration
  function GalxeSettingsPanel() {
    const { user } = useAuth()
    const [config, setConfig] = React.useState<any>(null)
    const [isLoading, setIsLoading] = React.useState(true)
    const [isEditing, setIsEditing] = React.useState(false)
    const [formData, setFormData] = React.useState({ apiToken: '', spaceId: '', spaceName: '', webhookSecret: '' })
    const [isSubmitting, setIsSubmitting] = React.useState(false)
    const [error, setError] = React.useState('')
    const [success, setSuccess] = React.useState('')

    React.useEffect(() => {
      if (user) {
        fetchConfig()
      } else {
        setIsLoading(false)
      }
    }, [user])

    const fetchConfig = async () => {
      try {
        const { supabase } = await import('@/lib/supabase-client')
        const { data: { session } } = await supabase.auth.getSession()

        if (!session?.access_token) return

        const res = await fetch('/api/galxe/config', {
          headers: { 'Authorization': `Bearer ${session.access_token}` },
        })

        if (res.ok) {
          const data = await res.json()
          setConfig(data.config)
          if (data.config) {
            setFormData({
              apiToken: '',
              spaceId: data.config.spaceId || '',
              spaceName: data.config.spaceName || '',
              webhookSecret: '',
            })
          }
        }
      } catch (err) {
        console.error('[v0] Error fetching Galxe config:', err)
        setError('Failed to load Galxe configuration')
      } finally {
        setIsLoading(false)
      }
    }

    const handleSaveConfig = async (e: React.FormEvent) => {
      e.preventDefault()
      setIsSubmitting(true)
      setError('')
      setSuccess('')

      try {
        const { supabase } = await import('@/lib/supabase-client')
        const { data: { session } } = await supabase.auth.getSession()

        if (!session?.access_token) {
          setError('Not authenticated')
          return
        }

        const res = await fetch('/api/galxe/config', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            apiToken: formData.apiToken || undefined,
            spaceId: formData.spaceId,
            spaceName: formData.spaceName,
            webhookSecret: formData.webhookSecret || undefined,
          }),
        })

        if (res.ok) {
          const data = await res.json()
          setSuccess('Galxe configuration saved successfully!')
          setConfig(data.config)
          setIsEditing(false)
          setFormData({
            apiToken: '',
            spaceId: data.config.spaceId || '',
            spaceName: data.config.spaceName || '',
            webhookSecret: data.config.webhookSecret || '',
          })
        } else {
          const errorData = await res.json()
          setError(errorData.error || 'Failed to save configuration')
        }
      } catch (err) {
        console.error('[v0] Error saving Galxe config:', err)
        setError('Error saving configuration')
      } finally {
        setIsSubmitting(false)
      }
    }

    const handleDeleteConfig = async () => {
      if (!confirm('Are you sure you want to delete the Galxe configuration? This cannot be undone.')) return

      try {
        const { supabase } = await import('@/lib/supabase-client')
        const { data: { session } } = await supabase.auth.getSession()

        if (!session?.access_token) return

        const res = await fetch('/api/galxe/config', {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${session.access_token}` },
        })

        if (res.ok) {
          setSuccess('Galxe configuration deleted')
          setConfig(null)
          setFormData({ apiToken: '', spaceId: '', spaceName: '', webhookSecret: '' })
          setIsEditing(false)
        } else {
          setError('Failed to delete configuration')
        }
      } catch (err) {
        console.error('[v0] Error deleting Galxe config:', err)
        setError('Error deleting configuration')
      }
    }

    if (isLoading) {
      return <div className="text-center py-12">Loading Galxe settings...</div>
    }

    return (
      <Card className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold">Galxe Integration</h2>
            <p className="text-sm text-muted-foreground mt-1">Configure your Galxe Space to enable quest synchronization</p>
          </div>
          {!isEditing && !config && (
            <button
              onClick={() => setIsEditing(true)}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors"
            >
              Connect Galxe
            </button>
          )}
          {!isEditing && config && (
            <button
              onClick={() => setIsEditing(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
            >
              Edit Settings
            </button>
          )}
        </div>

        {error && <p className="text-sm text-red-600 mb-4 p-3 bg-red-50 dark:bg-red-950 rounded">{error}</p>}
        {success && <p className="text-sm text-green-600 mb-4 p-3 bg-green-50 dark:bg-green-950 rounded">{success}</p>}

        {isEditing && (
          <form onSubmit={handleSaveConfig} className="mb-6 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">API Token *</label>
              <input
                type="password"
                value={formData.apiToken}
                onChange={(e) => setFormData({ ...formData, apiToken: e.target.value })}
                placeholder="Your Galxe API token"
                required={!config}
                className="w-full px-3 py-2 border rounded-lg bg-background"
              />
              <p className="text-xs text-muted-foreground mt-1">Get your API token from Galxe Developer Dashboard</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Space ID *</label>
                <input
                  type="text"
                  value={formData.spaceId}
                  onChange={(e) => setFormData({ ...formData, spaceId: e.target.value })}
                  placeholder="e.g., 12345"
                  required
                  className="w-full px-3 py-2 border rounded-lg bg-background"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Space Name *</label>
                <input
                  type="text"
                  value={formData.spaceName}
                  onChange={(e) => setFormData({ ...formData, spaceName: e.target.value })}
                  placeholder="e.g., Airpoints Quest Hub"
                  required
                  className="w-full px-3 py-2 border rounded-lg bg-background"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 text-white rounded-lg font-medium transition-colors"
              >
                {isSubmitting ? 'Saving...' : 'Save Configuration'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false)
                  setFormData({ apiToken: '', spaceId: config?.spaceId || '', spaceName: config?.spaceName || '', webhookSecret: '' })
                }}
                className="px-4 py-2 bg-gray-300 hover:bg-gray-400 text-black rounded-lg font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {config && !isEditing && (
          <div className="space-y-6">
            <div className="p-4 bg-green-50 dark:bg-green-950 rounded-lg border border-green-200 dark:border-green-800">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-green-900 dark:text-green-100">Connected to Galxe</p>
                  <p className="text-sm text-green-700 dark:text-green-300 mt-1">{config.spaceName}</p>
                  <p className="text-xs text-green-600 dark:text-green-400 mt-2">Space ID: {config.spaceId}</p>
                </div>
                <button
                  onClick={handleDeleteConfig}
                  className="px-3 py-1 text-sm bg-red-500 hover:bg-red-600 text-white rounded transition-colors"
                >
                  Disconnect
                </button>
              </div>
            </div>

            <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
              <p className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-3">Webhook Endpoint</p>
              <p className="text-xs text-blue-700 dark:text-blue-300 font-mono bg-blue-100 dark:bg-blue-900 p-2 rounded mb-2 break-all">
                {config.webhookEndpoint}
              </p>
              <p className="text-xs text-blue-600 dark:text-blue-400">Configure this URL in your Galxe Space settings to receive quest completion events</p>
            </div>

            <div className="p-4 bg-amber-50 dark:bg-amber-950 rounded-lg border border-amber-200 dark:border-amber-800">
              <p className="text-sm font-medium text-amber-900 dark:text-amber-100 mb-2">Integration Status</p>
              <ul className="text-sm text-amber-700 dark:text-amber-300 space-y-1">
                <li>✓ API connection ready</li>
                <li>✓ Webhook endpoint configured</li>
                <li>✓ Awaiting Galxe Space setup</li>
              </ul>
            </div>
          </div>
        )}

        {!config && !isEditing && (
          <div className="text-center py-8">
            <p className="text-muted-foreground mb-4">Galxe integration is not yet configured</p>
            <button
              onClick={() => setIsEditing(true)}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors"
            >
              Set Up Galxe Connection
            </button>
          </div>
        )}
      </Card>
    )
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <Tabs defaultValue="dashboard" className="w-full">
          <TabsList className="grid w-full gap-2 mb-8 auto-cols-max md:flex md:flex-wrap">
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            <TabsTrigger value="daily">Daily Rewards</TabsTrigger>
            <TabsTrigger value="quests">Quests</TabsTrigger>
            <TabsTrigger value="referral">Referral</TabsTrigger>
            <TabsTrigger value="tiers">Tiers</TabsTrigger>
            <TabsTrigger value="convert">Convert</TabsTrigger>
            <TabsTrigger value="convert-docs">Convert Docs</TabsTrigger>
            <TabsTrigger value="redeem">Redeem</TabsTrigger>
            <TabsTrigger value="partner-points">Partner Points</TabsTrigger>
            <TabsTrigger value="staking">Staking</TabsTrigger>
            <TabsTrigger value="marketplace">Marketplace</TabsTrigger>
            <TabsTrigger value="leaderboards">Leaderboards</TabsTrigger>
            <TabsTrigger value="subscription">Premium</TabsTrigger>
            <TabsTrigger value="docs">Docs</TabsTrigger>
            {canAccessAnalytics && <TabsTrigger value="analytics">Analytics</TabsTrigger>}
            {isAdmin && <TabsTrigger value="admin">Admin</TabsTrigger>}
            {(isAdmin || isPartner) && <TabsTrigger value="test">Test</TabsTrigger>}
          </TabsList>

          <TabsContent value="dashboard" className="space-y-6">
            <DashboardStats />
          </TabsContent>

          {/* Daily Rewards Tab */}
          <TabsContent value="daily" className="space-y-6">
            <DailyRewardsPanel />
          </TabsContent>

          {/* Quests Tab */}
          <TabsContent value="quests" className="space-y-6">
            <QuestsPanel />
          </TabsContent>

          {/* Referral Program Tab */}
          <TabsContent value="referral" className="space-y-6">
            <ReferralPanel />
          </TabsContent>

          {/* Tier Progression Tab */}
          <TabsContent value="tiers" className="space-y-6">
            <TierProgressionPanel />
          </TabsContent>

          {/* Convert & Redeem Hub Tab */}
          <TabsContent value="convert" className="space-y-6">
            <Tabs defaultValue="tokens" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="tokens">Tokens</TabsTrigger>
                <TabsTrigger value="marketplace">Redeem</TabsTrigger>
                <TabsTrigger value="burn">Burn</TabsTrigger>
              </TabsList>
              <TabsContent value="tokens">
                <ConvertPanel />
              </TabsContent>
              <TabsContent value="marketplace">
                <RedemptionPanel />
              </TabsContent>
              <TabsContent value="burn">
                <BurnPanel />
              </TabsContent>
            </Tabs>
          </TabsContent>

          {/* Convert Documentation Tab */}
          <TabsContent value="convert-docs" className="space-y-6">
            <ConvertDocumentation />
          </TabsContent>

          {/* Redeem Tab */}
          <TabsContent value="redeem" className="space-y-6">
            <RedemptionPanel />
          </TabsContent>

          {/* Partner Points Tab */}
          <TabsContent value="partner-points" className="space-y-6">
            <WhiteLabelPanel />
          </TabsContent>

          {/* Staking Tab */}
          <TabsContent value="staking" className="space-y-6">
            <StakingPanel />
          </TabsContent>

          {/* Marketplace Tab */}
          <TabsContent value="marketplace" className="space-y-6">
            <MarketplacePanel />
          </TabsContent>

          {/* Leaderboards Tab */}
          <TabsContent value="leaderboards" className="space-y-6">
            <LeaderboardPanel />
          </TabsContent>

          {/* Documentation Tab */}
          <TabsContent value="docs" className="space-y-6">
            <TierDocumentation />
          </TabsContent>

          {/* Premium Subscription Tab */}
          <TabsContent value="subscription" className="space-y-6">
            <SubscriptionPanel />
          </TabsContent>

          {/* Analytics Tab - Pro Only */}
          {canAccessAnalytics ? (
            <TabsContent value="analytics" className="space-y-6">
              <AnalyticsPanel tier={userSubscriptionTier} />
            </TabsContent>
          ) : null}

          {isAdmin && (
            <TabsContent value="admin" className="space-y-6">
              <AdminTierConfigPanel />
              <AdminConversionStats />
              <AdminLoyaltyPartners />
              <AdminMarketplaceItems />
              <AdminLeaderboardSponsors />
              <AdminBurnPerks />
              <AdminProjectsPanel />
              <QuestManagementPanel />
              <GalxeSettingsPanel />
              <Card className="p-6 mt-6">
                <h2 className="text-2xl font-bold mb-4">Additional Admin Tools</h2>
                <TestPanel adminMode={true} />
              </Card>
            </TabsContent>
          )}

          {(isAdmin || isPartner) && (
            <TabsContent value="test" className="space-y-6">
              <TestPanel adminMode={isAdmin} />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </main>
  )
}

// Daily Rewards Panel Component
function DailyRewardsPanel() {
  const { user } = useAuth()
  const [dailyStreak, setDailyStreak] = React.useState<number>(0)
  const [longestStreak, setLongestStreak] = React.useState<number>(0)
  const [isLoading, setIsLoading] = React.useState(false)
  const [claimed, setClaimed] = React.useState(false)
  const [error, setError] = React.useState('')

  React.useEffect(() => {
    fetchDailyStreak()
  }, [])

  const fetchDailyStreak = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const { data } = await supabase
        .from('daily_streaks')
        .select('*')
        .eq('user_id', session.user.id)
        .single()

      if (data) {
        setDailyStreak(data.current_streak || 0)
        setLongestStreak(data.longest_streak || 0)
      }
    } catch (err) {
      console.error('[v0] Error fetching daily streak:', err)
    }
  }

  const handleClaimReward = async () => {
    setIsLoading(true)
    setError('')
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        setError('Not authenticated')
        return
      }

      const res = await fetch('/api/daily/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
      })

      if (res.ok) {
        const result = await res.json()
        setDailyStreak(result.current_streak)
        setLongestStreak(result.longest_streak)
        setClaimed(true)
        setTimeout(() => setClaimed(false), 3000)
        await fetchDailyStreak()
      } else {
        const error = await res.json()
        setError(error.error || 'Failed to claim reward')
      }
    } catch (err) {
      console.error('[v0] Claim reward error:', err)
      setError('Error claiming reward')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h2 className="text-2xl font-bold mb-4">Daily Login Rewards</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-blue-50 dark:bg-blue-950 p-6 rounded-lg">
            <p className="text-sm text-muted-foreground mb-2">Current Streak</p>
            <p className="text-4xl font-bold text-blue-600 dark:text-blue-400">{dailyStreak}</p>
            <p className="text-xs text-muted-foreground mt-2">days</p>
          </div>
          <div className="bg-purple-50 dark:bg-purple-950 p-6 rounded-lg">
            <p className="text-sm text-muted-foreground mb-2">Longest Streak</p>
            <p className="text-4xl font-bold text-purple-600 dark:text-purple-400">{longestStreak}</p>
            <p className="text-xs text-muted-foreground mt-2">days</p>
          </div>
        </div>
        {error && <p className="text-sm text-red-600 mt-4">{error}</p>}
        <button
          onClick={handleClaimReward}
          disabled={isLoading || claimed}
          className="mt-6 w-full px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg font-medium transition-colors"
        >
          {claimed ? 'Reward Claimed!' : isLoading ? 'Claiming...' : 'Claim Daily Reward (10 pts)'}
        </button>
      </Card>
    </div>
  )
}

// Multi-Project Quests Panel Component
function QuestsPanel() {
  const { user } = useAuth()
  const [projects, setProjects] = React.useState<any[]>([])
  const [selectedProject, setSelectedProject] = React.useState<string | null>(null)
  const [quests, setQuests] = React.useState<any[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [completing, setCompleting] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (user) {
      fetchProjects()
    } else {
      setIsLoading(false)
    }
  }, [user])

  const fetchProjects = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        console.log('[v0] No auth token available')
        setIsLoading(false)
        return
      }

      const res = await fetch('/api/projects/list', {
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      })

      if (res.ok) {
        const data = await res.json()
        console.log('[v0] Projects fetched:', data.projects?.length)
        setProjects(data.projects || [])
        
        // Auto-select first project (preferring Atlas)
        const projects = data.projects || []
        const atlasProject = projects.find((p: any) => p.name.toLowerCase() === 'atlas')
        const firstProject = atlasProject || projects[0]
        
        if (firstProject) {
          console.log('[v0] Auto-selecting project:', firstProject.name)
          setSelectedProject(firstProject.id)
          await fetchProjectQuests(firstProject.id, session.access_token)
        }
      } else {
        const errorData = await res.json()
        console.error('[v0] Projects fetch failed:', res.status, errorData)
      }
      setIsLoading(false)
    } catch (err) {
      console.error('[v0] Error fetching projects:', err)
      setIsLoading(false)
    }
  }

  const fetchProjectQuests = async (projectId: string, token: string) => {
    try {
      const res = await fetch(`/api/projects/quests?project_id=${projectId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })

      if (res.ok) {
        const data = await res.json()
        setQuests(data.quests || [])
      }
    } catch (err) {
      console.error('[v0] Error fetching project quests:', err)
    }
  }

  const handleProjectChange = async (projectId: string) => {
    setSelectedProject(projectId)
    setQuests([])
    
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()
      
      if (!session?.access_token) return
      
      await fetchProjectQuests(projectId, session.access_token)
    } catch (err) {
      console.error('[v0] Error switching projects:', err)
    }
  }

  const handleCompleteQuest = async (questId: string) => {
    if (!selectedProject) return
    
    setCompleting(questId)
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) return

      const res = await fetch('/api/projects/complete-quest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ quest_id: questId, project_id: selectedProject }),
      })

      if (res.ok) {
        await fetchProjectQuests(selectedProject, session.access_token)
      }
    } catch (err) {
      console.error('[v0] Error completing quest:', err)
    } finally {
      setCompleting(null)
    }
  }

  if (isLoading) {
    return <div className="text-center py-12">Loading projects...</div>
  }

  const currentProject = projects.find(p => p.id === selectedProject)

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h2 className="text-2xl font-bold mb-6">Project Quests Hub</h2>
        
        {/* Project Selector */}
        {projects.length > 0 && (
          <div className="mb-6">
            <label className="text-sm font-medium text-muted-foreground block mb-2">Select Project</label>
            <div className="flex flex-wrap gap-2">
              {projects.map(project => (
                <button
                  key={project.id}
                  onClick={() => handleProjectChange(project.id)}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    selectedProject === project.id
                      ? 'bg-blue-600 text-white dark:bg-purple-600'
                      : 'bg-gray-200 text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200'
                  }`}
                >
                  {project.name} ({project.type})
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Project Info */}
        {currentProject && (
          <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg mb-6">
            <p className="font-semibold text-blue-900 dark:text-blue-100">{currentProject.name}</p>
            <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
              {currentProject.description || 'No description'}
            </p>
            <p className="text-xs text-blue-600 dark:text-blue-400 mt-2">Type: {currentProject.type}</p>
          </div>
        )}

        {/* Quests List */}
        <div className="grid gap-4">
          {quests.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No quests available for this project</p>
          ) : (
            quests.map(quest => {
              const userProgress = quest.user_progress
              const isCompleted = userProgress?.status === 'completed'

              return (
                <Card key={quest.id} className="p-4 border-l-4 border-l-blue-500">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg">{quest.title}</h3>
                      <p className="text-sm text-muted-foreground mt-1">{quest.description}</p>
                      <p className="text-sm font-medium text-blue-600 dark:text-blue-400 mt-2">
                        Reward: {quest.points} points
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Action: {quest.required_action}
                      </p>
                    </div>
                    <button
                      onClick={() => !isCompleted && handleCompleteQuest(quest.id)}
                      disabled={isCompleted || completing === quest.id}
                      className={`ml-4 px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap ${
                        isCompleted
                          ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                    >
                      {isCompleted ? 'Completed' : completing === quest.id ? 'Completing...' : 'Complete'}
                    </button>
                  </div>
                </Card>
              )
            })
          )}
        </div>
      </Card>
    </div>
  )
}

// Referral Program Panel Component
function ReferralPanel() {
  const { user, walletAddress, userRole } = useAuth()
  const [referralCode, setReferralCode] = React.useState<string>('')
  const [referralStats, setReferralStats] = React.useState<{
    totalReferrals: number
    earnedPoints: number
    pendingRewards: number
    activeReferrals: number
  } | null>(null)
  const [subscriptionTier, setSubscriptionTier] = React.useState<string>('free')
  const [multiplier, setMultiplier] = React.useState<number>(1.0)
  const [isLoading, setIsLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [copied, setCopied] = React.useState(false)

  React.useEffect(() => {
    fetchReferralData()
    fetchSubscriptionData()
  }, [])

  const fetchSubscriptionData = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) return

      const res = await fetch('/api/subscription/status', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
      })

      if (res.ok) {
        const data = await res.json()
        setSubscriptionTier(data.tier || 'free')
        setMultiplier(data.multiplier || 1.0)
      }
    } catch {
      // Default to free tier
    }
  }

  const fetchReferralData = async () => {
    setIsLoading(true)
    setError('')
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        setError('Not authenticated')
        setIsLoading(false)
        return
      }

      // Fetch referral code (GET with auth header)
      const codeRes = await fetch('/api/referral/generate', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
      }).catch(() => null)

      if (codeRes?.ok) {
        const { code } = await codeRes.json()
        setReferralCode(code)
      }

      // Fetch referral stats (GET with auth header)
      const statsRes = await fetch('/api/referral/stats', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
      }).catch(() => null)

      if (statsRes?.ok) {
        const stats = await statsRes.json()
        setReferralStats(stats)
      }
    } catch (err) {
      console.error('[v0] Referral fetch error:', err)
      setError('Failed to load referral data')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCopyCode = () => {
    if (referralCode) {
      navigator.clipboard.writeText(referralCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const shareMessage = `Join Airpoints with my referral code: ${referralCode} and earn 100 bonus points! 🎉`
  const shareUrl = referralCode ? `${typeof window !== 'undefined' ? window.location.origin : ''}/invite/${referralCode}` : ''

  const handleShare = (platform: string) => {
    console.log('[v0] handleShare called with platform:', platform)
    if (!referralCode) {
      console.log('[v0] No referral code available')
      return
    }

    const url = encodeURIComponent(shareUrl)
    const message = encodeURIComponent(shareMessage)
    let shareLink = ''

    switch (platform) {
      case 'twitter':
        shareLink = `https://twitter.com/intent/tweet?text=${message}&url=${url}`
        break
      case 'telegram':
        shareLink = `https://t.me/share/url?url=${url}&text=${message}`
        break
      case 'whatsapp':
        shareLink = `https://wa.me/?text=${message} ${url}`
        break
      case 'linkedin':
        shareLink = `https://www.linkedin.com/sharing/share-offsite/?url=${url}`
        break
      case 'facebook':
        shareLink = `https://www.facebook.com/sharer/sharer.php?u=${url}`
        break
      case 'copy':
        navigator.clipboard.writeText(`${shareMessage} ${shareUrl}`)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
        console.log('[v0] Copied to clipboard')
        return
      case 'native':
        if (navigator.share) {
          console.log('[v0] Using native share API')
          navigator.share({
            title: 'Airpoints Referral',
            text: shareMessage,
            url: shareUrl,
          }).catch((err) => {
            console.log('[v0] Native share error:', err)
          })
        } else {
          console.log('[v0] Native share not available, falling back to clipboard')
          navigator.clipboard.writeText(`${shareMessage} ${shareUrl}`)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }
        return
    }

    if (shareLink) {
      console.log('[v0] Opening share link:', platform)
      window.open(shareLink, '_blank', 'noopener,noreferrer')
    }
  }

  const referralUrl = referralCode 
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/invite/${referralCode}`
    : ''

  return (
    <div className="space-y-6">
      {/* Header with Pro Badge */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-3xl font-bold text-foreground mb-2">Referral Program</h2>
          <p className="text-muted-foreground">
            Invite users to Airpoints and earn 100 points per successful referral
            {multiplier > 1.0 && ` (with ${multiplier}x Pro multiplier)`}
          </p>
        </div>
        {multiplier > 1.0 && (
          <div className="flex flex-col items-end gap-2">
            {subscriptionTier === 'pro_plus' ? (
              <div className="px-3 py-1 bg-amber-500/20 text-amber-900 dark:text-amber-100 border border-amber-500/30 rounded-full text-sm font-semibold flex items-center gap-1">
                <span>✨ Pro Plus</span>
              </div>
            ) : (
              <div className="px-3 py-1 bg-blue-500/20 text-blue-900 dark:text-blue-100 border border-blue-500/30 rounded-full text-sm font-semibold flex items-center gap-1">
                <span>👑 Pro</span>
              </div>
            )}
            <p className="text-xs text-muted-foreground">{multiplier}x Multiplier Active</p>
          </div>
        )}
      </div>

      {error && (
        <Card className="p-4 bg-destructive/10 border-destructive/30">
          <p className="text-sm text-destructive">{error}</p>
        </Card>
      )}

      {/* Your Referral Code Section */}
      <Card className="p-6 border-primary/30 bg-primary/5">
        <h3 className="text-lg font-semibold mb-4 text-foreground">Your Referral Code</h3>
        
        {isLoading ? (
          <div className="h-16 bg-muted/30 rounded-lg animate-pulse" />
        ) : referralCode ? (
          <div className="space-y-4">
            {/* Code Display */}
            <div className="flex items-center gap-3 p-4 bg-background/50 rounded-lg border border-border/50">
              <code className="text-lg font-mono font-bold text-primary flex-1">
                {referralCode}
              </code>
              <button
                onClick={handleCopyCode}
                className="px-3 py-2 bg-primary text-primary-foreground rounded hover:bg-primary/90 transition-colors text-sm font-medium"
              >
                {copied ? '✓ Copied' : 'Copy'}
              </button>
            </div>

            {/* Referral URL */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Referral Link</label>
              <div className="flex items-center gap-2 p-3 bg-background/50 rounded-lg border border-border/50 overflow-hidden">
                <code className="text-xs font-mono text-muted-foreground truncate">
                  {referralUrl}
                </code>
              </div>
            </div>

            {/* Social Share Buttons */}
            <div className="space-y-3">
              <label className="text-sm font-medium text-muted-foreground">Share Your Code</label>
              <div className="flex flex-wrap gap-2">
                {/* Native Share Button - Always show, will fallback to copy if not supported */}
                <button
                  onClick={() => handleShare('native')}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 dark:bg-purple-600 dark:hover:bg-purple-700 text-white rounded-lg transition-colors text-sm font-medium"
                >
                  <Share2 size={16} />
                  Share
                </button>

                {/* Twitter */}
                <button
                  onClick={() => handleShare('twitter')}
                  className="flex items-center gap-2 px-3 py-2 bg-black hover:bg-gray-900 text-white rounded-lg transition-colors text-sm font-medium"
                  title="Share on Twitter/X"
                >
                  <Twitter size={16} />
                  <span className="hidden sm:inline">X</span>
                </button>

                {/* Telegram */}
                <button
                  onClick={() => handleShare('telegram')}
                  className="flex items-center gap-2 px-3 py-2 bg-[#0088cc] hover:bg-[#0077b5] text-white rounded-lg transition-colors text-sm font-medium"
                  title="Share on Telegram"
                >
                  <MessageCircle size={16} />
                  <span className="hidden sm:inline">Telegram</span>
                </button>

                {/* WhatsApp */}
                <button
                  onClick={() => handleShare('whatsapp')}
                  className="flex items-center gap-2 px-3 py-2 bg-[#25D366] hover:bg-[#20BA5A] text-white rounded-lg transition-colors text-sm font-medium"
                  title="Share on WhatsApp"
                >
                  <MessageCircle size={16} />
                  <span className="hidden sm:inline">WhatsApp</span>
                </button>

                {/* LinkedIn */}
                <button
                  onClick={() => handleShare('linkedin')}
                  className="flex items-center gap-2 px-3 py-2 bg-[#0A66C2] hover:bg-[#095195] text-white rounded-lg transition-colors text-sm font-medium"
                  title="Share on LinkedIn"
                >
                  <Linkedin size={16} />
                  <span className="hidden sm:inline">LinkedIn</span>
                </button>

                {/* Facebook */}
                <button
                  onClick={() => handleShare('facebook')}
                  className="flex items-center gap-2 px-3 py-2 bg-[#1877F2] hover:bg-[#165FD8] text-white rounded-lg transition-colors text-sm font-medium"
                  title="Share on Facebook"
                >
                  <Facebook size={16} />
                  <span className="hidden sm:inline">Facebook</span>
                </button>
              </div>
            </div>

            {/* Share Instructions */}
            <div className="p-4 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/30 rounded-lg">
              <p className="text-sm text-blue-900 dark:text-blue-100">
                <strong>💡 Share your code:</strong> Send your referral code or link to friends. They'll receive a bonus when they sign up, and you'll earn 100 Airpoints per successful referral.
              </p>
            </div>
          </div>
        ) : (
          <p className="text-muted-foreground">No referral code available</p>
        )}
      </Card>

      {/* Referral Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground mb-2">Total Referrals</p>
          <p className="text-2xl font-bold text-foreground">
            {referralStats?.totalReferrals ?? 0}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground mb-2">Points Earned</p>
          <p className="text-2xl font-bold text-green-600">
            +{referralStats?.earnedPoints ?? 0}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground mb-2">Active Referrals</p>
          <p className="text-2xl font-bold text-blue-600">
            {referralStats?.activeReferrals ?? 0}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground mb-2">Pending Rewards</p>
          <p className="text-2xl font-bold text-amber-600">
            {referralStats?.pendingRewards ?? 0}
          </p>
        </Card>
      </div>

      {/* Referral Program Info */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4 text-foreground">How It Works</h3>
        <ul className="space-y-3 text-sm">
          <li className="flex gap-3">
            <span className="font-bold text-primary">1.</span>
            <span className="text-muted-foreground">Share your referral code with friends and colleagues</span>
          </li>
          <li className="flex gap-3">
            <span className="font-bold text-primary">2.</span>
            <span className="text-muted-foreground">They sign up using your code and join Airpoints</span>
          </li>
          <li className="flex gap-3">
            <span className="font-bold text-primary">3.</span>
            <span className="text-muted-foreground">You automatically earn 100 Airpoints per referral</span>
          </li>
          <li className="flex gap-3">
            <span className="font-bold text-primary">4.</span>
            <span className="text-muted-foreground">Redeem your points for rewards and exclusive perks</span>
          </li>
        </ul>
      </Card>

      {/* Terms */}
      <Card className="p-4 bg-muted/30 border-muted/50">
        <p className="text-xs text-muted-foreground">
          <strong>Referral Terms:</strong> You earn 100 Airpoints per user who signs up with your referral code and completes email verification. Fraudulent referrals may be subject to review and removal. Rewards are processed within 24-48 hours of referral completion.
        </p>
      </Card>
    </div>
  )
}

// Premium Subscription Panel Component
function SubscriptionPanel() {
  const { user, userRole } = useAuth()
  const [subscription, setSubscription] = React.useState<{
    tier: 'free' | 'pro' | 'pro_plus'
    status: string
    multiplier: number
    currentPeriodEnd?: string
    paymentMethod?: string
  } | null>(null)
  const [isLoading, setIsLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [showUpgradeModal, setShowUpgradeModal] = React.useState(false)
  const [selectedTier, setSelectedTier] = React.useState<'pro' | 'pro_plus' | null>(null)
  const [upgrading, setUpgrading] = React.useState(false)
  React.useEffect(() => {
    if (user?.id) {
      fetchSubscriptionData()
    }
  }, [user?.id])

  const fetchSubscriptionData = async () => {
    setIsLoading(true)
    setError('')
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        setSubscription({ tier: 'free', status: 'active', multiplier: 1.0 })
        setIsLoading(false)
        return
      }

      const res = await fetch('/api/subscription/status', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
      })

      if (!res.ok) throw new Error('Failed to fetch subscription')
      const data = await res.json()
      setSubscription(data)
    } catch {
      setSubscription({ tier: 'free', status: 'active', multiplier: 1.0 })
    } finally {
      setIsLoading(false)
    }
  }

  const handleUpgrade = async (tier: 'pro' | 'pro_plus') => {
    setUpgrading(true)
    setError('')
    try {
      const token = localStorage.getItem('sb-token')
      if (!token) {
        setError('Not authenticated')
        return
      }

      const res = await fetch('/api/subscription/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          tier,
          payment_method: 'card',
          email: user?.email,
        }),
      })

      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.error || 'Upgrade failed')
      }

      const data = await res.json()
      console.log('[v0] Subscription created:', data)

      // Refresh subscription data
      await fetchSubscriptionData()
      setShowUpgradeModal(false)

      // Show success message
      alert(`Successfully upgraded to ${tier.replace('_', ' ')}!`)
    } catch (err) {
      console.error('[v0] Upgrade error:', err)
      setError(err instanceof Error ? err.message : 'Upgrade failed')
    } finally {
      setUpgrading(false)
    }
  }

  const handleDowngrade = async (tier: 'free' | 'pro') => {
    if (!confirm(`Downgrade to ${tier === 'free' ? 'Free' : 'Pro'}? Your current plan will end at the next billing cycle.`)) {
      return
    }

    setUpgrading(true)
    setError('')
    try {
      const token = localStorage.getItem('sb-token')
      if (!token) {
        setError('Not authenticated')
        return
      }

      const res = await fetch('/api/subscription/downgrade', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ tier }),
      })

      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.error || 'Downgrade failed')
      }

      await fetchSubscriptionData()
      alert('Subscription downgraded successfully')
    } catch (err) {
      console.error('[v0] Downgrade error:', err)
      setError(err instanceof Error ? err.message : 'Downgrade failed')
    } finally {
      setUpgrading(false)
    }
  }

  const tiers = [
    {
      id: 'free',
      name: 'Free',
      price: '$0',
      period: 'Forever',
      multiplier: 1.0,
      features: [
        'Basic Airpoints earning',
        'Standard referral program',
        'Email support',
        'Basic profile',
      ],
      description: 'Perfect for getting started',
    },
    {
      id: 'pro',
      name: 'Pro',
      price: '$4.99',
      period: '/month',
      multiplier: 1.25,
      features: [
        '1.25x Airpoints multiplier',
        'Priority support',
        'Advanced analytics',
        'Custom referral links',
        'Monthly rewards',
      ],
      description: 'Most popular for active users',
      recommended: true,
    },
    {
      id: 'pro_plus',
      name: 'Pro Plus',
      price: '$9.99',
      period: '/month',
      multiplier: 1.5,
      features: [
        '1.5x Airpoints multiplier',
        '24/7 priority support',
        'Advanced analytics & insights',
        'VIP marketplace access',
        'Early access to features',
        'Personal account manager',
      ],
      description: 'For power users and partners',
    },
  ]

  const currentTier = subscription?.tier || 'free'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold text-foreground mb-2">Premium Subscription</h2>
        <p className="text-muted-foreground">
          Upgrade to earn more Airpoints with multipliers and unlock premium features
        </p>
      </div>

      {error && (
        <Card className="p-4 bg-destructive/10 border-destructive/30">
          <p className="text-sm text-destructive">{error}</p>
        </Card>
      )}

      {/* Current Subscription */}
      {subscription && !isLoading && (
        <Card className="p-6 border-primary/30 bg-primary/5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-foreground">Current Plan</h3>
              <p className="text-sm text-muted-foreground capitalize">{subscription.tier === 'pro_plus' ? 'Pro Plus' : subscription.tier}</p>
            </div>
            <div className="text-right">
              {subscription.tier !== 'free' && (
                <p className="text-2xl font-bold text-primary">{subscription.multiplier}x Multiplier</p>
              )}
              <p className="text-xs text-muted-foreground mt-1 capitalize">{subscription.status}</p>
            </div>
          </div>

          {subscription.currentPeriodEnd && (
            <p className="text-xs text-muted-foreground">
              Next billing: {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
            </p>
          )}
        </Card>
      )}

      {isLoading && (
        <Card className="p-6 animate-pulse bg-muted/30">
          <div className="h-20 bg-muted/50 rounded" />
        </Card>
      )}

      {/* Tier Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {tiers.map((tier) => {
          const isCurrent = currentTier === tier.id
          return (
            <Card
              key={tier.id}
              className={`p-6 relative flex flex-col transition-all ${
                isCurrent
                  ? 'border-primary/50 bg-primary/5 ring-2 ring-primary/20'
                  : 'border-border/50 hover:border-primary/30'
              } ${tier.recommended && !isCurrent ? 'ring-2 ring-primary/30' : ''}`}
            >
              {tier.recommended && !isCurrent && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2">
                  <span className="px-3 py-1 bg-primary text-primary-foreground text-xs font-bold rounded-full">
                    Recommended
                  </span>
                </div>
              )}

              <h3 className="text-xl font-bold text-foreground mb-1">{tier.name}</h3>
              <p className="text-xs text-muted-foreground mb-4">{tier.description}</p>

              <div className="mb-4">
                <p className="text-3xl font-bold text-foreground">
                  {tier.price}
                  <span className="text-sm font-normal text-muted-foreground ml-1">{tier.period}</span>
                </p>
                {tier.multiplier > 1 && (
                  <p className="text-sm text-primary font-semibold mt-2">{tier.multiplier}x Points Multiplier</p>
                )}
              </div>

              <ul className="space-y-2 mb-6 flex-1">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm">
                    <span className="text-primary font-bold mt-0.5">✓</span>
                    <span className="text-foreground">{feature}</span>
                  </li>
                ))}
              </ul>

              {isCurrent ? (
                <button className="w-full px-4 py-2 bg-muted text-muted-foreground rounded-lg font-medium cursor-not-allowed">
                  Current Plan
                </button>
              ) : tier.id === 'free' ? (
                <button
                  onClick={() => handleDowngrade('free')}
                  disabled={upgrading || isLoading}
                  className="w-full px-4 py-2 bg-muted text-foreground rounded-lg font-medium hover:bg-muted/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {upgrading ? 'Processing...' : 'Downgrade'}
                </button>
              ) : (
                <button
                  onClick={() => handleUpgrade(tier.id as 'pro' | 'pro_plus')}
                  disabled={upgrading || isLoading}
                  className="w-full px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {upgrading ? 'Processing...' : 'Upgrade Now'}
                </button>
              )}
            </Card>
          )
        })}
      </div>

      {/* Benefits */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4 text-foreground">Why Upgrade?</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="font-medium text-foreground">Earn More Airpoints</p>
            <p className="text-muted-foreground">1.25x - 1.5x multiplier on all your activities</p>
          </div>
          <div>
            <p className="font-medium text-foreground">Priority Support</p>
            <p className="text-muted-foreground">Faster responses and dedicated support team</p>
          </div>
          <div>
            <p className="font-medium text-foreground">Advanced Analytics</p>
            <p className="text-muted-foreground">Detailed insights into your earnings and referrals</p>
          </div>
          <div>
            <p className="font-medium text-foreground">VIP Features</p>
            <p className="text-muted-foreground">Early access to new features and exclusive perks</p>
          </div>
        </div>
      </Card>

      {/* FAQ */}
      <Card className="p-6 bg-muted/30 border-muted/50">
        <h3 className="text-lg font-semibold mb-4 text-foreground">Subscription FAQs</h3>
        <div className="space-y-3 text-sm">
          <div>
            <p className="font-medium text-foreground">Can I change my plan?</p>
            <p className="text-muted-foreground">Yes, you can upgrade or downgrade anytime. Changes take effect immediately for upgrades or at the next billing cycle for downgrades.</p>
          </div>
          <div>
            <p className="font-medium text-foreground">How does the multiplier work?</p>
            <p className="text-muted-foreground">Your subscription multiplier is applied to all Airpoints you earn from referrals, rewards, and other activities. Pro is 1.25x, Pro Plus is 1.5x.</p>
          </div>
          <div>
            <p className="font-medium text-foreground">What happens if I cancel?</p>
            <p className="text-muted-foreground">You'll keep all your earned Airpoints but revert to the Free tier and lose access to premium features at the end of your billing cycle.</p>
          </div>
        </div>
      </Card>

      {/* Stripe Note */}
      <Card className="p-4 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/30">
        <p className="text-sm text-blue-900 dark:text-blue-100">
          <strong>Note:</strong> Payment processing powered by Stripe. Your subscription data is securely stored and your payment information is never stored on our servers.
        </p>
      </Card>
    </div>
  )
}

// Advanced Analytics Panel Component - Pro/Pro Plus Only
function AnalyticsPanel({ tier }: { tier: string }) {
  const { data: analyticsData, error, isLoading } = useSWR('/api/analytics/user')
  const [formattedData, setFormattedData] = React.useState<{
    totalEarnings: number
    referralEarnings: number
    rewardEarnings: number
    averageMultiplier: number
    monthlyTrend: Array<{ date: string; points: number }>
  } | null>(null)

  React.useEffect(() => {
    if (analyticsData) {
      // Transform API response to match UI expectations
      const earning_breakdown = analyticsData.earning_breakdown || {}
      const monthly_stats = analyticsData.monthly_stats || {}
      
      setFormattedData({
        totalEarnings: analyticsData.total_earned || 0,
        referralEarnings: earning_breakdown.referrals || 0,
        rewardEarnings: earning_breakdown.quests || 0,
        averageMultiplier: analyticsData.average_multiplier || 1.0,
        monthlyTrend: (analyticsData.last_30_days || []).map((entry: any) => ({
          date: new Date(entry.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          points: entry.points_earned || 0,
        })),
      })
    }
  }, [analyticsData])

  const isPlatinum = tier === 'pro_plus'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold text-foreground mb-2">Advanced Analytics</h2>
        <p className="text-muted-foreground">
          Detailed insights into your Airpoints earnings {isPlatinum && '& exclusive Pro Plus metrics'}
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="p-6 animate-pulse">
              <div className="h-20 bg-muted/50 rounded" />
            </Card>
          ))}
        </div>
      ) : (
        <>
          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="p-6 bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-950/20 dark:to-blue-900/10 border-blue-200/50 dark:border-blue-800/50">
              <p className="text-sm text-muted-foreground mb-1">Total Earnings</p>
              <p className="text-3xl font-bold text-blue-900 dark:text-blue-100">
                {formattedData?.totalEarnings.toLocaleString()}
              </p>
              <p className="text-xs text-blue-700/70 dark:text-blue-300/70 mt-2">+15% vs last month</p>
            </Card>

            <Card className="p-6 bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-950/20 dark:to-green-900/10 border-green-200/50 dark:border-green-800/50">
              <p className="text-sm text-muted-foreground mb-1">Referral Earnings</p>
              <p className="text-3xl font-bold text-green-900 dark:text-green-100">
                {formattedData?.referralEarnings.toLocaleString()}
              </p>
              <p className="text-xs text-green-700/70 dark:text-green-300/70 mt-2">From active referrals</p>
            </Card>

            <Card className="p-6 bg-gradient-to-br from-purple-50 to-purple-100/50 dark:from-purple-950/20 dark:to-purple-900/10 border-purple-200/50 dark:border-purple-800/50">
              <p className="text-sm text-muted-foreground mb-1">Reward Earnings</p>
              <p className="text-3xl font-bold text-purple-900 dark:text-purple-100">
                {formattedData?.rewardEarnings.toLocaleString()}
              </p>
              <p className="text-xs text-purple-700/70 dark:text-purple-300/70 mt-2">With {formattedData?.averageMultiplier}x multiplier</p>
            </Card>
          </div>

          {/* Multiplier Info */}
          <Card className="p-6 border-primary/30 bg-primary/5">
            <h3 className="text-lg font-semibold mb-3 text-foreground">Your Multiplier Impact</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground mb-1">Current Multiplier</p>
                <p className="text-2xl font-bold text-primary">{formattedData?.averageMultiplier}x</p>
              </div>
              <div>
                <p className="text-muted-foreground mb-1">Monthly Boost</p>
                <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                  +{Math.round((formattedData?.totalEarnings || 0) * ((formattedData?.averageMultiplier || 1) - 1))}
                </p>
              </div>
            </div>
          </Card>

          {/* Pro Plus Exclusive */}
          {isPlatinum && (
            <Card className="p-6 border-amber-300/50 bg-gradient-to-br from-amber-50 to-amber-100/50 dark:from-amber-950/20 dark:to-amber-900/10">
              <div className="flex items-start gap-3">
                <span className="text-2xl">✨</span>
                <div>
                  <h4 className="font-semibold text-amber-900 dark:text-amber-100 mb-1">Pro Plus Exclusive Features</h4>
                  <ul className="text-sm text-amber-800/80 dark:text-amber-200/80 space-y-1">
                    <li>✓ Advanced trend analysis with 90-day history</li>
                    <li>✓ Predictive earnings forecasts</li>
                    <li>✓ Custom report generation</li>
                    <li>✓ Personal account manager access</li>
                  </ul>
                </div>
              </div>
            </Card>
          )}

          {/* Monthly Trend */}
          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-4 text-foreground">Recent Activity</h3>
            <div className="space-y-3">
              {formattedData?.monthlyTrend.map((item) => (
                <div key={item.date} className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground w-24">{item.date}</span>
                  <div className="flex-1 mx-4 h-8 bg-muted rounded flex items-center">
                    <div
                      className="h-full bg-primary rounded flex items-center justify-end pr-2 transition-all"
                      style={{ width: `${(item.points / Math.max(...(formattedData?.monthlyTrend?.map(i => i.points) || [6000]))) * 100}%` }}
                    >
                      <span className="text-xs font-semibold text-primary-foreground">{item.points.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      {/* Upgrade Prompt if not Pro Plus */}
      {tier === 'pro' && (
        <Card className="p-4 border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-800/50">
          <p className="text-sm text-amber-900 dark:text-amber-100">
            <strong>Unlock more insights:</strong> Upgrade to Pro Plus for predictive analytics, advanced reporting, and personal account management.
          </p>
        </Card>
      )}
    </div>
  )
}

// Admin Projects Management Panel
function AdminProjectsPanel() {
  const { user } = useAuth()
  const [projects, setProjects] = React.useState<any[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [showForm, setShowForm] = React.useState(false)
  const [editingProjectId, setEditingProjectId] = React.useState<string | null>(null)
  const [formData, setFormData] = React.useState({ name: '', type: 'internal', description: '' })
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [error, setError] = React.useState('')
  const [success, setSuccess] = React.useState('')

  React.useEffect(() => {
    if (user) {
      fetchProjects()
    } else {
      setIsLoading(false)
    }
  }, [user])

  const fetchProjects = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) return

      const res = await fetch('/api/admin/projects', {
        headers: { 'Authorization': `Bearer ${session.access_token}` },
      })

      if (res.ok) {
        const data = await res.json()
        setProjects(data.projects || [])
      }
    } catch (err) {
      console.error('[v0] Error fetching projects:', err)
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setError('')
    setSuccess('')

    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        setError('Not authenticated')
        return
      }

      const res = await fetch('/api/admin/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(formData),
      })

      if (res.ok) {
        const data = await res.json()
        setSuccess(`Project "${data.project.name}" created successfully!`)
        setFormData({ name: '', type: 'internal', description: '' })
        setShowForm(false)
        setEditingProjectId(null)
        await fetchProjects()
      } else {
        const errorData = await res.json()
        setError(errorData.error || 'Failed to create project')
      }
    } catch (err) {
      console.error('[v0] Error creating project:', err)
      setError('Error creating project')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEditProject = (project: any) => {
    setFormData({
      name: project.name,
      type: project.type,
      description: project.description || '',
    })
    setEditingProjectId(project.id)
    setShowForm(true)
  }

  if (isLoading) {
    return <div className="text-center py-12">Loading projects...</div>
  }

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold">Projects Management</h2>
          <button
            onClick={() => {
              setShowForm(!showForm)
              if (!showForm) {
                setEditingProjectId(null)
                setFormData({ name: '', type: 'internal', description: '' })
              }
            }}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
          >
            {showForm ? 'Cancel' : 'Create Project'}
          </button>
        </div>

        {error && <p className="text-sm text-red-600 mb-4 p-3 bg-red-50 dark:bg-red-950 rounded">{error}</p>}
        {success && <p className="text-sm text-green-600 mb-4 p-3 bg-green-50 dark:bg-green-950 rounded">{success}</p>}

        {showForm && (
          <form onSubmit={handleCreateProject} className="mb-6 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Project Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., My Partner Project"
                required
                className="w-full px-3 py-2 border rounded-lg bg-background"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Type</label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg bg-background"
              >
                <option value="internal">Internal (Atlas/Flipper)</option>
                <option value="b2b">B2B Partner</option>
                <option value="whitelabel">White-Label</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Project description"
                rows={3}
                className="w-full px-3 py-2 border rounded-lg bg-background"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg font-medium transition-colors"
              >
                {isSubmitting ? 'Saving...' : editingProjectId ? 'Update Project' : 'Create Project'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false)
                  setEditingProjectId(null)
                  setFormData({ name: '', type: 'internal', description: '' })
                }}
                className="px-4 py-2 bg-gray-300 hover:bg-gray-400 dark:bg-gray-700 text-black dark:text-white rounded-lg font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Active Projects ({projects.length})</h3>
          {projects.length === 0 ? (
            <p className="text-muted-foreground">No projects created yet</p>
          ) : (
            <div className="grid gap-4">
              {projects.map(project => (
                <Card key={project.id} className="p-4 border-l-4 border-l-blue-500">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-semibold text-lg">{project.name}</h4>
                      <p className="text-sm text-muted-foreground mt-1">{project.description}</p>
                      <div className="flex gap-4 mt-2">
                        <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded">
                          {project.type}
                        </span>
                        <span className="text-xs bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 px-2 py-1 rounded">
                          {project.status}
                        </span>
                      </div>
                    </div>
                    <button 
                      onClick={() => handleEditProject(project)}
                      className="px-3 py-1 text-sm bg-blue-500 hover:bg-blue-600 text-white rounded transition-colors"
                    >
                      Edit
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
