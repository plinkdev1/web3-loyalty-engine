'use client'

import { useCallback, useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AlertCircle, ShoppingCart, History, Loader2, CheckCircle2 } from 'lucide-react'
import { authedFetch } from '@/lib/authed-fetch'

interface MarketplaceItem {
  id: string
  name: string
  description: string
  category: 'nft' | 'physical' | 'digital' | 'voucher' | 'rwa'
  cost_points: number
  image_url: string | null
  stock_remaining: number | null
  stock_total: number | null
  min_tier: string
  active: boolean
}

interface Redemption {
  id: string
  item_id: string
  points_spent: number
  fulfillment_status: string
  created_at: string
  marketplace_items: {
    name: string
    category: string
    image_url: string | null
  }
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  processing: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  fulfilled: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  cancelled: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
}

export function MarketplacePanel() {
  const [items, setItems] = useState<MarketplaceItem[]>([])
  const [history, setHistory] = useState<Redemption[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [loading, setLoading] = useState(true)
  const [balance, setBalance] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [selectedItem, setSelectedItem] = useState<MarketplaceItem | null>(null)
  const [showConfirm, setShowConfirm] = useState(false)
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [redeeming, setRedeeming] = useState(false)

  const loadData = useCallback(async () => {
    try {
      const [itemsRes, histRes, balRes] = await Promise.all([
        authedFetch('/api/marketplace/items?limit=50'),
        authedFetch('/api/marketplace/history'),
        authedFetch('/api/airpoints/balance'),
      ])
      if (itemsRes.ok) {
        const d = await itemsRes.json()
        setItems(d.items || [])
      }
      if (histRes.ok) {
        const d = await histRes.json()
        setHistory(d.redemptions || [])
      }
      if (balRes.ok) {
        const d = await balRes.json()
        setBalance(d.balance || 0)
      }
    } catch {
      setError('Failed to load marketplace. Please ensure you are logged in.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])

  const handleRedeem = useCallback(async () => {
    if (!selectedItem) return
    setRedeeming(true)
    setError(null)
    try {
      const res = await authedFetch('/api/marketplace/redeem', {
        method: 'POST',
        body: JSON.stringify({ itemId: selectedItem.id, deliveryAddress }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to redeem item')
        return
      }
      setSuccessMsg(`"${selectedItem.name}" redeemed successfully!`)
      setShowConfirm(false)
      setSelectedItem(null)
      setDeliveryAddress('')
      await loadData()
    } catch {
      setError('Request failed. Please try again.')
    } finally {
      setRedeeming(false)
    }
  }, [selectedItem, deliveryAddress, loadData])

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const categories = ['all', ...Array.from(new Set(items.map(i => i.category)))]
  const filteredItems = selectedCategory === 'all'
    ? items
    : items.filter(i => i.category === selectedCategory)

  return (
    <>
      <Tabs defaultValue="browse" className="space-y-4">
        <TabsList>
          <TabsTrigger value="browse">
            <ShoppingCart className="h-4 w-4 mr-2" />Browse
          </TabsTrigger>
          <TabsTrigger value="history">
            <History className="h-4 w-4 mr-2" />History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="browse" className="space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-2xl font-bold">Marketplace</h2>
              <p className="text-sm text-muted-foreground mt-1">Redeem your Airpoints for real rewards</p>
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

          <div className="flex gap-2 flex-wrap">
            {categories.map(cat => (
              <Button
                key={cat}
                variant={selectedCategory === cat ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedCategory(cat)}
                className="capitalize"
              >
                {cat === 'all' ? 'All Items' : cat}
              </Button>
            ))}
          </div>

          {filteredItems.length === 0 ? (
            <Card className="p-12 text-center text-muted-foreground">
              No items available in this category.
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredItems.map(item => {
                const outOfStock = item.stock_remaining != null && item.stock_remaining <= 0
                const canAfford = balance >= item.cost_points
                return (
                  <Card key={item.id} className={`overflow-hidden transition-shadow hover:shadow-lg ${outOfStock ? 'opacity-60' : ''}`}>
                    {item.image_url && (
                      <div className="aspect-video bg-muted overflow-hidden">
                        <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="p-4 space-y-3">
                      <div>
                        <div className="flex items-start justify-between gap-1">
                          <p className="font-semibold text-sm line-clamp-1">{item.name}</p>
                          <Badge className="text-xs capitalize shrink-0">{item.category}</Badge>
                        </div>
                        {item.min_tier !== 'free' && (
                          <p className="text-xs text-orange-600 mt-0.5">{item.min_tier.replace('_', ' ')} required</p>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">{item.description}</p>
                      <div className="flex items-center justify-between">
                        <span className="text-lg font-bold text-primary">{item.cost_points.toLocaleString()}</span>
                        <span className="text-xs text-muted-foreground">
                          {item.stock_remaining != null
                            ? outOfStock ? 'Out of stock' : `${item.stock_remaining} left`
                            : 'Unlimited'}
                        </span>
                      </div>
                      <Button
                        className="w-full"
                        size="sm"
                        disabled={outOfStock || !canAfford}
                        onClick={() => {
                          setError(null)
                          setSuccessMsg(null)
                          setSelectedItem(item)
                          setShowConfirm(true)
                        }}
                      >
                        <ShoppingCart className="h-4 w-4 mr-2" />
                        {!canAfford ? 'Insufficient Balance' : 'Redeem'}
                      </Button>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <h2 className="text-2xl font-bold">Redemption History</h2>
          {history.length === 0 ? (
            <Card className="p-12 text-center text-muted-foreground">
              No redemptions yet. Browse the marketplace to get started!
            </Card>
          ) : (
            <div className="space-y-2">
              {history.map(r => (
                <Card key={r.id} className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{r.marketplace_items?.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(r.created_at).toLocaleDateString()} &middot; {r.points_spent.toLocaleString()} pts
                      </p>
                    </div>
                    <Badge className={`text-xs capitalize ${STATUS_COLORS[r.fulfillment_status] || ''}`}>
                      {r.fulfillment_status}
                    </Badge>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Confirmation Modal */}
      {showConfirm && selectedItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md">
            <div className="p-6 space-y-4">
              <h3 className="font-semibold text-lg">Confirm Redemption</h3>
              <div className="rounded-lg bg-muted p-3 text-sm">
                <p className="font-medium">{selectedItem.name}</p>
                <p className="text-muted-foreground mt-0.5">
                  Cost: <span className="font-semibold text-primary">{selectedItem.cost_points.toLocaleString()} Airpoints</span>
                </p>
                <p className="text-muted-foreground">
                  Remaining balance: {(balance - selectedItem.cost_points).toLocaleString()} pts
                </p>
              </div>

              {selectedItem.category === 'physical' && (
                <div>
                  <label className="text-sm font-medium">Delivery Address *</label>
                  <textarea
                    value={deliveryAddress}
                    onChange={e => setDeliveryAddress(e.target.value)}
                    placeholder="Enter your full delivery address"
                    className="w-full mt-1 p-2 rounded-md border bg-background text-sm resize-none"
                    rows={3}
                  />
                </div>
              )}

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setShowConfirm(false)
                    setSelectedItem(null)
                    setDeliveryAddress('')
                  }}
                  disabled={redeeming}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1"
                  onClick={handleRedeem}
                  disabled={redeeming || (selectedItem.category === 'physical' && !deliveryAddress.trim())}
                >
                  {redeeming ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Processing...</> : 'Confirm'}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </>
  )
}
