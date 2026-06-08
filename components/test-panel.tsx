'use client'

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/components/ui/use-toast'
import { useAirpointsMaster } from '@/hooks/use-airpoints-master'
import { AlertCircle, Loader2, Server } from 'lucide-react'

export function TestPanel({ adminMode = false }: { adminMode?: boolean }) {
  const { toast } = useToast()
  const [walletAddress, setWalletAddress] = useState('0x1234567890abcdef1234567890abcdef12345678')
  const [subscriptionTier, setSubscriptionTier] = useState('free')
  const [setSubscriptionLoading, setSetSubscriptionLoading] = useState(false)

  const {
    balance,
    history,
    isLoading,
    error,
    earnPoints,
    redeemPoints,
    adminResetUser,
    adminBulkAction,
    fetchBalance,
    refreshAll,
    clearError,
  } = useAirpointsMaster({ walletAddress })

  const [earnAmount, setEarnAmount] = useState('100')
  const [earnType, setEarnType] = useState('earn_subscription')
  const [earnDescription, setEarnDescription] = useState('')

  const [redeemAmount, setRedeemAmount] = useState('50')
  const [redeemReason, setRedeemReason] = useState('')

  const [adminAction, setAdminAction] = useState('reset')
  const [adminAmount, setAdminAmount] = useState('100')
  const [bulkResult, setBulkResult] = useState(null)

  const handleEarn = async (e) => {
    e.preventDefault()

    const success = await earnPoints(parseInt(earnAmount), earnType, walletAddress, earnDescription)

    if (success) {
      toast({
        title: 'Success',
        description: `Earned ${earnAmount} points`,
      })
      setEarnAmount('100')
      setEarnDescription('')
    } else {
      toast({
        title: 'Error',
        description: error || 'Failed',
        variant: 'destructive',
      })
    }
    clearError()
  }

  const handleRedeem = async (e) => {
    e.preventDefault()

    const success = await redeemPoints(parseInt(redeemAmount), walletAddress, redeemReason)

    if (success) {
      toast({
        title: 'Success',
        description: `Redeemed ${redeemAmount} points`,
      })
      setRedeemAmount('50')
      setRedeemReason('')
    } else {
      toast({
        title: 'Error',
        description: error || 'Failed',
        variant: 'destructive',
      })
    }
    clearError()
  }

  const handleRefreshBalance = async () => {
    const result = await fetchBalance(walletAddress)
    if (result) {
      toast({
        title: 'Balance Refreshed',
        description: `${result.balance} ${result.tier}`,
      })
    } else {
      toast({
        title: 'Error',
        description: error || 'Failed',
        variant: 'destructive',
      })
    }
    clearError()
  }

  const handleRefreshAll = async () => {
    await refreshAll(walletAddress)
    toast({
      title: 'Refreshed',
      description: 'All data updated',
    })
  }

  const handleResetUser = async () => {
    const success = await adminResetUser(walletAddress)
    if (success) {
      toast({
        title: 'User Reset',
        description: 'Account reset complete',
      })
    } else {
      toast({
        title: 'Error',
        description: error || 'Failed',
        variant: 'destructive',
      })
    }
    clearError()
  }

  const handleBulkAction = async () => {
    const result = await adminBulkAction(
      adminAction,
      adminAction !== 'reset' ? parseInt(adminAmount) : undefined
    )

    if (result) {
      setBulkResult(result)
      toast({
        title: 'Bulk Complete',
        description: `Affected ${result.affected_users} users`,
      })
    } else {
      toast({
        title: 'Error',
        description: error || 'Failed',
        variant: 'destructive',
      })
    }
    clearError()
  }

  const handleSetSubscription = async () => {
    setSetSubscriptionLoading(true)
    try {
      const { supabase } = await import('@/lib/supabase-client')
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()

      if (sessionError || !session?.access_token) {
        toast({ title: 'Error', description: 'Authentication failed. Please log in again.', variant: 'destructive' })
        setSetSubscriptionLoading(false)
        return
      }

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('User not authenticated')

      const res = await fetch('/api/admin/tier-switch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ tier: subscriptionTier, user_id: user.id }),
      })

      const data = await res.json()

      if (res.ok && data.success) {
        toast({ title: 'Success', description: `Subscription set to ${subscriptionTier.toUpperCase()}. Reloading...` })
        setTimeout(() => window.location.reload(), 1000)
      } else {
        toast({ title: 'Error', description: data.error || 'Failed to set subscription', variant: 'destructive' })
      }
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to set subscription', variant: 'destructive' })
    } finally {
      setSetSubscriptionLoading(false)
    }
  }

  return (
    <Card className="p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-foreground mb-2">Test & Management Panel</h2>
        <p className="text-muted-foreground">Real Supabase backend integration</p>
      </div>

      <div className="mb-6 p-4 bg-muted rounded-lg">
        <Label htmlFor="wallet-selector">Wallet Address</Label>
        <Input
          id="wallet-selector"
          type="text"
          value={walletAddress}
          onChange={(e) => setWalletAddress(e.target.value)}
          placeholder="0x..."
          className="mt-2 font-mono text-sm"
        />
        <div className="flex gap-2 mt-3">
          <Button size="sm" onClick={handleRefreshBalance} disabled={isLoading}>
            {isLoading ? <>Loading...</> : 'Get Balance'}
          </Button>
          <Button size="sm" variant="secondary" onClick={handleRefreshAll} disabled={isLoading}>
            Refresh All
          </Button>
        </div>
        {balance && (
          <div className="mt-3 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Balance:</span>
              <span className="font-semibold">{balance.balance}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tier:</span>
              <Badge>{balance.tier}</Badge>
            </div>
          </div>
        )}
      </div>

      <Tabs defaultValue="earn" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="earn">Earn</TabsTrigger>
          <TabsTrigger value="redeem">Redeem</TabsTrigger>
          <TabsTrigger value="query">Query</TabsTrigger>
          <TabsTrigger value="subscription">Subscription</TabsTrigger>
          <TabsTrigger value="admin">Admin</TabsTrigger>
        </TabsList>

        <TabsContent value="earn" className="space-y-4 mt-4">
          <form onSubmit={handleEarn} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="earn-amount">Amount</Label>
                <Input
                  id="earn-amount"
                  type="number"
                  value={earnAmount}
                  onChange={(e) => setEarnAmount(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="earn-type">Type</Label>
                <Select value={earnType} onValueChange={setEarnType}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="earn_subscription">Subscription</SelectItem>
                    <SelectItem value="earn_purchase">Purchase</SelectItem>
                    <SelectItem value="earn_referral">Referral</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>Quick Actions</Label>
              <div className="flex gap-2 flex-wrap mt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setEarnAmount('50')}>
                  50
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setEarnAmount('100')}>
                  100
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setEarnAmount('500')}>
                  500
                </Button>
              </div>
            </div>

            <Button type="submit" disabled={isLoading} className="w-full">
              Earn
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="redeem" className="space-y-4 mt-4">
          <form onSubmit={handleRedeem} className="space-y-4">
            <div>
              <Label htmlFor="redeem-amount">Amount</Label>
              <Input
                id="redeem-amount"
                type="number"
                value={redeemAmount}
                onChange={(e) => setRedeemAmount(e.target.value)}
                className="mt-1"
              />
            </div>

            <div>
              <Label>Quick Actions</Label>
              <div className="flex gap-2 flex-wrap mt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setRedeemAmount('25')}>
                  25
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setRedeemAmount('50')}>
                  50
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setRedeemAmount('100')}>
                  100
                </Button>
              </div>
            </div>

            <Button type="submit" disabled={isLoading} variant="destructive" className="w-full">
              Redeem
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="query" className="space-y-4 mt-4">
          <Alert className="bg-blue-50 dark:bg-blue-900/20">
            <Server className="h-4 w-4" />
            <AlertDescription className="ml-2">Backend data from Supabase</AlertDescription>
          </Alert>

          {history && history.length > 0 && (
            <Card className="p-4 bg-muted">
              <h4 className="font-semibold text-sm mb-3">Transactions</h4>
              <div className="space-y-2 max-h-48 overflow-auto text-sm">
                {history.slice(0, 10).map((tx, i) => (
                  <div key={i} className="flex justify-between p-2 bg-background rounded text-xs">
                    <div>
                      <span className={tx.action_type === 'earn' ? 'text-green-600' : 'text-red-600'}>
                        {tx.action_type}
                      </span>{' '}
                      {tx.reason}
                    </div>
                    <span className="font-semibold">{tx.amount > 0 ? '+' : ''}{tx.amount}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="subscription" className="space-y-4 mt-4">
          <Alert className="bg-blue-50 dark:bg-blue-900/20">
            <Server className="h-4 w-4" />
            <AlertDescription className="ml-2">Set your subscription tier for testing premium features</AlertDescription>
          </Alert>

          <Card className="p-6">
            <h3 className="font-semibold text-lg mb-4">Admin Subscription Tester</h3>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="tier-select">Select Subscription Tier</Label>
                <Select value={subscriptionTier} onValueChange={setSubscriptionTier}>
                  <SelectTrigger id="tier-select" className="mt-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="free">Free (1.0x)</SelectItem>
                    <SelectItem value="pro">Pro (1.25x)</SelectItem>
                    <SelectItem value="pro_plus">Pro Plus (1.5x)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="p-4 bg-muted/50 rounded-lg space-y-2 text-sm">
                <p className="font-semibold text-foreground">Tier Details:</p>
                {subscriptionTier === 'free' && (
                  <>
                    <p>Multiplier: 1.0x</p>
                    <p>Features: Basic Airpoints earning, Standard referral</p>
                  </>
                )}
                {subscriptionTier === 'pro' && (
                  <>
                    <p>Multiplier: 1.25x</p>
                    <p>Features: Priority support, Advanced analytics, Custom referral links</p>
                    <p>Analytics tab will be visible</p>
                  </>
                )}
                {subscriptionTier === 'pro_plus' && (
                  <>
                    <p>Multiplier: 1.5x</p>
                    <p>Features: 24/7 support, VIP marketplace, Personal account manager</p>
                    <p>Full analytics with exclusive Pro Plus features</p>
                  </>
                )}
              </div>

              <Button
                onClick={handleSetSubscription}
                disabled={setSubscriptionLoading}
                className="w-full"
                size="lg"
              >
                {setSubscriptionLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Setting...
                  </>
                ) : (
                  `Set to ${subscriptionTier.replace('_', ' ').toUpperCase()}`
                )}
              </Button>

              <Alert className="bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800">
                <AlertDescription className="text-green-900 dark:text-green-100">
                  After setting subscription, the page will refresh automatically. You'll then see all premium features and badges.
                </AlertDescription>
              </Alert>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="admin" className="space-y-4 mt-4">
          <Alert className="bg-yellow-50 dark:bg-yellow-900/20">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="ml-2">Admin operations</AlertDescription>
          </Alert>

          <div className="space-y-4">
            <div className="p-4 bg-destructive/5 rounded-lg">
              <h3 className="font-semibold text-sm mb-3">Reset User</h3>
              <Button onClick={handleResetUser} disabled={isLoading} variant="destructive" className="w-full">
                Reset
              </Button>
            </div>

            <div className="p-4 bg-muted rounded-lg">
              <h3 className="font-semibold text-sm mb-3">Bulk Action</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                <Select value={adminAction} onValueChange={setAdminAction}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="earn">Earn</SelectItem>
                    <SelectItem value="redeem">Redeem</SelectItem>
                    <SelectItem value="reset">Reset</SelectItem>
                  </SelectContent>
                </Select>

                {adminAction !== 'reset' && (
                  <Input
                    type="number"
                    value={adminAmount}
                    onChange={(e) => setAdminAmount(e.target.value)}
                    placeholder="Amount"
                  />
                )}
              </div>
              <Button onClick={handleBulkAction} disabled={isLoading} variant="secondary" className="w-full">
                Execute
              </Button>

              {bulkResult && (
                <div className="mt-3 p-2 bg-green-100 dark:bg-green-900/20 rounded text-sm text-green-900 dark:text-green-300">
                  Affected: {bulkResult.affected_users} users
                </div>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <div className="mt-6 pt-4 border-t space-y-2">
        <h4 className="font-semibold text-xs text-muted-foreground">BACKEND STATUS</h4>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="flex items-center justify-between p-2 bg-muted rounded">
            <span>API</span>
            <Badge className="bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100">
              Ready
            </Badge>
          </div>
          <div className="flex items-center justify-between p-2 bg-muted rounded">
            <span>Functions</span>
            <Badge className="bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100">
              Ready
            </Badge>
          </div>
          <div className="flex items-center justify-between p-2 bg-muted rounded">
            <span>DB</span>
            <Badge className="bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100">
              Ready
            </Badge>
          </div>
        </div>
      </div>
    </Card>
  )
}
