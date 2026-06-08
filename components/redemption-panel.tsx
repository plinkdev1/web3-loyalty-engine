'use client'

import { useState, useEffect } from 'react'
import { Card } from '@/components/ui/card'
import { AlertCircle, Gift, ShoppingCart, CheckCircle, Clock } from 'lucide-react'

type Offering = {
  id: string
  name: string
  description: string
  offering_type: string
  points_cost: number
  image_url?: string
  stock_quantity?: number
  tier_required?: string
}

type RedemptionRequest = {
  id: string
  points_spent: number
  status: string
  created_at: string
  redemption_offerings: {
    name: string
    offering_type: string
    image_url?: string
  }
}

export function RedemptionPanel() {
  const [offerings, setOfferings] = useState<Offering[]>([])
  const [history, setHistory] = useState<RedemptionRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [selectedOffering, setSelectedOffering] = useState<Offering | null>(null)
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [showModal, setShowModal] = useState(false)

  useEffect(() => {
    fetchOfferings()
    fetchHistory()
  }, [])

  const fetchOfferings = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) return

      const res = await fetch('/api/redemption/offerings', {
        headers: { 'Authorization': `Bearer ${session.access_token}` },
      })

      if (res.ok) {
        const data = await res.json()
        setOfferings(data.offerings || [])
      }
    } catch (err) {
      console.error('[v0] Error fetching offerings:', err)
    } finally {
      setLoading(false)
    }
  }

  const fetchHistory = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) return

      const res = await fetch('/api/redemption/history?limit=10', {
        headers: { 'Authorization': `Bearer ${session.access_token}` },
      })

      if (res.ok) {
        const data = await res.json()
        setHistory(data.requests || [])
      }
    } catch (err) {
      console.error('[v0] Error fetching history:', err)
    }
  }

  const handleRedeem = async () => {
    if (!selectedOffering) return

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

      const res = await fetch('/api/redemption/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          offering_id: selectedOffering.id,
          delivery_address: deliveryAddress || null,
        }),
      })

      const data = await res.json()

      if (res.ok) {
        setSuccess(`Successfully redeemed ${selectedOffering.name}!`)
        setShowModal(false)
        setSelectedOffering(null)
        setDeliveryAddress('')
        await fetchOfferings()
        await fetchHistory()
      } else {
        setError(data.error || 'Redemption failed')
      }
    } catch (err) {
      console.error('[v0] Error redeeming:', err)
      setError('Failed to process redemption')
    } finally {
      setLoading(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-600'
      case 'processing': return 'text-blue-600'
      case 'failed': return 'text-red-600'
      default: return 'text-yellow-600'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4" />
      case 'processing': return <Clock className="w-4 h-4" />
      default: return <Clock className="w-4 h-4" />
    }
  }

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h2 className="text-2xl font-bold mb-6">Redeem Airpoints</h2>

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

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {offerings.map((offering) => (
            <div key={offering.id} className="border rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
              {offering.image_url && (
                <img src={offering.image_url} alt={offering.name} className="w-full h-40 object-cover rounded-lg mb-3" />
              )}
              <h3 className="font-semibold text-lg mb-2">{offering.name}</h3>
              <p className="text-sm text-muted-foreground mb-3">{offering.description}</p>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded">
                  {offering.offering_type}
                </span>
                <span className="font-bold text-blue-600">{offering.points_cost.toLocaleString()} pts</span>
              </div>
              {offering.stock_quantity !== null && (
                <p className="text-xs text-muted-foreground mb-3">Stock: {offering.stock_quantity}</p>
              )}
              <button
                onClick={() => {
                  setSelectedOffering(offering)
                  setShowModal(true)
                }}
                disabled={offering.stock_quantity === 0}
                className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
              >
                <ShoppingCart className="w-4 h-4" />
                Redeem
              </button>
            </div>
          ))}
        </div>

        {offerings.length === 0 && !loading && (
          <p className="text-center text-muted-foreground py-8">No redemption offerings available</p>
        )}
      </Card>

      {/* Recent Redemptions */}
      <Card className="p-6">
        <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
          <Gift className="w-5 h-5" />
          Recent Redemptions
        </h3>
        <div className="space-y-3">
          {history.map((request) => (
            <div key={request.id} className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-3">
                {request.redemption_offerings?.image_url && (
                  <img src={request.redemption_offerings.image_url} alt="" className="w-12 h-12 object-cover rounded" />
                )}
                <div>
                  <p className="font-medium">{request.redemption_offerings?.name}</p>
                  <p className="text-sm text-muted-foreground">{request.points_spent.toLocaleString()} pts</p>
                </div>
              </div>
              <div className={`flex items-center gap-2 ${getStatusColor(request.status)}`}>
                {getStatusIcon(request.status)}
                <span className="text-sm font-medium capitalize">{request.status}</span>
              </div>
            </div>
          ))}
          {history.length === 0 && (
            <p className="text-center text-muted-foreground py-4">No redemptions yet</p>
          )}
        </div>
      </Card>

      {/* Redemption Modal */}
      {showModal && selectedOffering && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold mb-4">Confirm Redemption</h3>
            <p className="mb-4">Redeem <strong>{selectedOffering.name}</strong> for <strong>{selectedOffering.points_cost.toLocaleString()} Airpoints</strong>?</p>
            
            {selectedOffering.offering_type === 'physical_good' && (
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2">Delivery Address</label>
                <textarea
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Enter your delivery address..."
                  rows={3}
                  className="w-full px-3 py-2 border rounded-lg bg-background"
                />
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowModal(false)
                  setSelectedOffering(null)
                  setDeliveryAddress('')
                }}
                className="flex-1 px-4 py-2 border rounded-lg font-medium hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={handleRedeem}
                disabled={loading}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium disabled:opacity-50"
              >
                {loading ? 'Processing...' : 'Confirm'}
              </button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
