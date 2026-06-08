'use client'

import { useState, useEffect } from 'react'
import { Card } from '@/components/ui/card'
import { AlertCircle, ArrowRight, CheckCircle, Coins } from 'lucide-react'

type WhiteLabelBalance = {
  id: string
  balance: number
  lifetime_earned: number
  white_label_brands: {
    brand_name: string
    display_name: string
    icon_url?: string
    primary_color: string
    is_convertible_to_airpoints: boolean
  }
}

export function WhiteLabelPanel() {
  const [balances, setBalances] = useState<WhiteLabelBalance[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [converting, setConverting] = useState<string | null>(null)
  const [convertAmount, setConvertAmount] = useState<{ [key: string]: string }>({})

  useEffect(() => {
    fetchBalances()
  }, [])

  const fetchBalances = async () => {
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) return

      const res = await fetch('/api/white-label/balance', {
        headers: { 'Authorization': `Bearer ${session.access_token}` },
      })

      if (res.ok) {
        const data = await res.json()
        setBalances(data.balances || [])
      }
    } catch (err) {
      console.error('[v0] Error fetching balances:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleConvert = async (brandId: string, brandName: string) => {
    const amount = parseInt(convertAmount[brandId] || '0')
    
    if (amount <= 0) {
      setError('Please enter a valid amount')
      return
    }

    setError('')
    setSuccess('')
    setConverting(brandId)

    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) {
        setError('Please log in')
        return
      }

      const res = await fetch('/api/white-label/convert', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          brand_id: brandId,
          amount: amount,
        }),
      })

      const data = await res.json()

      if (res.ok) {
        setSuccess(`Converted ${data.brand_points_spent} ${brandName} to ${data.airpoints_received} Airpoints!`)
        setConvertAmount({ ...convertAmount, [brandId]: '' })
        await fetchBalances()
      } else {
        setError(data.error || 'Conversion failed')
      }
    } catch (err) {
      console.error('[v0] Error converting:', err)
      setError('Failed to convert points')
    } finally {
      setConverting(null)
    }
  }

  if (loading) {
    return (
      <Card className="p-6">
        <p className="text-center text-muted-foreground">Loading partner points...</p>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
          <Coins className="w-6 h-6" />
          Partner Points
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

        <div className="grid gap-4">
          {balances.map((balance) => (
            <div
              key={balance.id}
              className="border rounded-lg p-4"
              style={{ borderColor: balance.white_label_brands.primary_color + '40' }}
            >
              <div className="flex items-center gap-3 mb-4">
                {balance.white_label_brands.icon_url && (
                  <img
                    src={balance.white_label_brands.icon_url}
                    alt={balance.white_label_brands.display_name}
                    className="w-10 h-10 rounded-full"
                  />
                )}
                <div className="flex-1">
                  <h3 className="font-semibold text-lg">{balance.white_label_brands.display_name}</h3>
                  <p className="text-2xl font-bold" style={{ color: balance.white_label_brands.primary_color }}>
                    {balance.balance.toLocaleString()}
                  </p>
                </div>
                <div className="text-right text-sm text-muted-foreground">
                  <p>Lifetime Earned</p>
                  <p className="font-medium">{balance.lifetime_earned.toLocaleString()}</p>
                </div>
              </div>

              {balance.white_label_brands.is_convertible_to_airpoints && (
                <div className="border-t pt-4">
                  <label className="block text-sm font-medium mb-2">Convert to Airpoints</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={convertAmount[balance.id] || ''}
                      onChange={(e) => setConvertAmount({ ...convertAmount, [balance.id]: e.target.value })}
                      placeholder="Amount"
                      min="1"
                      max={balance.balance}
                      className="flex-1 px-3 py-2 border rounded-lg bg-background"
                    />
                    <button
                      onClick={() => handleConvert(balance.id, balance.white_label_brands.display_name)}
                      disabled={converting === balance.id || !convertAmount[balance.id]}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
                    >
                      {converting === balance.id ? (
                        'Converting...'
                      ) : (
                        <>
                          Convert
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Note: Conversion rates may vary based on brand settings
                  </p>
                </div>
              )}
            </div>
          ))}

          {balances.length === 0 && (
            <p className="text-center text-muted-foreground py-8">
              No partner points balances yet. Earn points from partner apps!
            </p>
          )}
        </div>
      </Card>
    </div>
  )
}
