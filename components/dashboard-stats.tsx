'use client'

import { useState, useEffect } from 'react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { TrendingUp, Award, Clock, Zap, RefreshCw, Wallet, LogOut, Crown, Sparkles } from 'lucide-react'
import { useAuth } from '@/context/auth-context'
import { formatWalletAddress, detectChainFromAddress } from '@/lib/wallet-auth'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

// Component for displaying Pro badge
export function ProBadge({ tier, multiplier }: { tier: string; multiplier: number }) {
  if (tier === 'free') return null

  const isProPlus = tier === 'pro_plus'
  return (
    <div className="flex items-center gap-2">
      {isProPlus ? (
        <Badge className="bg-amber-500/20 text-amber-900 dark:text-amber-100 border-amber-500/30">
          <Sparkles className="w-3 h-3 mr-1" />
          Pro Plus {multiplier}x
        </Badge>
      ) : (
        <Badge className="bg-blue-500/20 text-blue-900 dark:text-blue-100 border-blue-500/30">
          <Crown className="w-3 h-3 mr-1" />
          Pro {multiplier}x
        </Badge>
      )}
    </div>
  )
}

// Mock data for stats and history
const mockStats = {
  globalBalance: 12850,
  globalTier: 'Gold',
  globalLifetime: 25340,
  nextTier: 25000,
}

const mockSlaveStats = [
  {
    id: 'atlas',
    name: 'Atlas',
    balance: 2850,
    tier: 'Silver',
    lastEarned: '2024-02-08 14:32',
  },
  {
    id: 'flipper',
    name: 'Flipper',
    balance: 1500,
    tier: 'Bronze',
    lastEarned: '2024-02-07 10:15',
  },
  {
    id: 'treezures',
    name: 'Treezures',
    balance: 3200,
    tier: 'Silver',
    lastEarned: '2024-02-08 16:20',
  },
  {
    id: 'dust',
    name: 'Dust',
    balance: 2100,
    tier: 'Bronze',
    lastEarned: '2024-02-06 09:45',
  },
  {
    id: 'orya',
    name: 'Orya',
    balance: 1950,
    tier: 'Bronze',
    lastEarned: '2024-02-05 14:30',
  },
  {
    id: 'dx_arena',
    name: 'DX Arena',
    balance: 750,
    tier: 'Bronze',
    lastEarned: '2024-02-04 11:00',
  },
  {
    id: 'monkey_bowls',
    name: 'Monkey Bowls',
    balance: 500,
    tier: 'Bronze',
    lastEarned: '2024-02-03 13:20',
  },
  {
    id: 'nut_cracker',
    name: 'Nut Cracker',
    balance: 0,
    tier: 'None',
    lastEarned: 'Never',
  },
  {
    id: 'clutch',
    name: 'Clutch',
    balance: 0,
    tier: 'None',
    lastEarned: 'Never',
  },
]

const mockHistory = [
  {
    id: 1,
    source: 'Atlas',
    type: 'earn',
    description: 'Purchase on Atlas App',
    amount: 250,
    date: '2024-02-08',
    time: '14:32',
  },
  {
    id: 2,
    source: 'Treezures',
    type: 'redeem',
    description: 'Redeemed for discount',
    amount: -100,
    date: '2024-02-07',
    time: '10:15',
  },
  {
    id: 3,
    source: 'Flipper',
    type: 'earn',
    description: 'Referral bonus',
    amount: 500,
    date: '2024-02-06',
    time: '09:45',
  },
  {
    id: 4,
    source: 'Atlas',
    type: 'earn',
    description: 'Sign up bonus',
    amount: 100,
    date: '2024-02-01',
    time: '16:20',
  },
  {
    id: 5,
    source: 'Dust',
    type: 'redeem',
    description: 'Cashback withdrawal',
    amount: -50,
    date: '2024-01-28',
    time: '11:30',
  },
]

const tierColors = {
  Bronze: 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100',
  Silver: 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100',
  Gold: 'bg-yellow-100 text-yellow-900 dark:bg-yellow-900 dark:text-yellow-100',
  Platinum: 'bg-blue-100 text-blue-900 dark:bg-blue-900 dark:text-blue-100',
  None: 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-100',
}

export function DashboardStats() {
  const [isLoading, setIsLoading] = useState(false)
  const [mounted, setMounted] = useState(false)
  const { user, walletAddress, userRole, authType, logout } = useAuth()

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleRefresh = async () => {
    setIsLoading(true)
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1000))
    setIsLoading(false)
  }

  const progressPercent = (mockStats.globalBalance / mockStats.nextTier) * 100

  if (!mounted) {
    return <div>Loading...</div>
  }

  const displayAddress = user?.email || walletAddress
  const chain = walletAddress ? detectChainFromAddress(walletAddress) : 'unknown'

  return (
    <div className="space-y-6">
      {/* Auth Status & Wallet Info Card */}
      {displayAddress && (
        <Card className="p-6 bg-gradient-to-r from-primary/5 to-primary/10 border-primary/20">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              {authType === 'wallet' || authType === 'zklogin' ? (
                <Wallet className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              ) : (
                <div className="w-5 h-5 rounded-full bg-blue-500/20 flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400" />
                </div>
              )}
              <div>
                <h3 className="text-sm font-medium text-muted-foreground">
                  {authType === 'email' ? 'Email Authentication' : authType === 'wallet' ? 'Wallet Connected' : 'ZK Login (Ephemeral)'}
                </h3>
                <p className="text-lg font-semibold text-foreground font-mono">
                  {formatWalletAddress(displayAddress, 8)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-medium">
                {userRole?.role || 'user'}
              </Badge>
              {authType === 'wallet' && chain !== 'unknown' && (
                <Badge variant="secondary" className="text-xs">
                  {chain}
                </Badge>
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground mb-4">
            {authType === 'email' &&
              'Email-based authentication. Admins and partners have 2FA enforced.'}
            {authType === 'wallet' &&
              `Wallet signature-verified. Chain: ${chain}. This is your primary authentication method for points and redemption.`}
            {authType === 'zklogin' &&
              'Ephemeral wallet - no private keys needed. Perfect for gasless Sui transactions and new user onboarding.'}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={logout}
              className="gap-1 bg-transparent"
            >
              <LogOut className="w-3 h-3" />
              Sign Out
            </Button>
            {authType === 'wallet' && (
              <Button
                size="sm"
                variant="ghost"
                className="text-xs"
                disabled
              >
                Wallet info (wallet SDK integration pending)
              </Button>
            )}
          </div>
        </Card>
      )}
      {/* Global Summary Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-foreground">Master Dashboard</h2>
          <Button
            size="sm"
            variant="outline"
            onClick={handleRefresh}
            disabled={isLoading}
            className="gap-2 bg-transparent"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Global Balance */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-muted-foreground">Global Balance</h3>
              <TrendingUp className="w-4 h-4 text-primary" />
            </div>
            {isLoading ? (
              <Skeleton className="h-10 w-24" />
            ) : (
              <>
                <div className="text-3xl font-bold text-foreground">
                  {mockStats.globalBalance.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground mt-2">AP Points (Master)</p>
              </>
            )}
          </Card>

          {/* Global Tier */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-muted-foreground">Master Tier</h3>
              <Award className="w-4 h-4 text-primary" />
            </div>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <div
                  className={`inline-block px-3 py-1 rounded-full font-semibold text-base ${
                    tierColors[mockStats.globalTier as keyof typeof tierColors]
                  }`}
                >
                  {mockStats.globalTier}
                </div>
                <p className="text-xs text-muted-foreground mt-2">Member Status</p>
              </>
            )}
          </Card>

          {/* Lifetime Points */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-muted-foreground">Lifetime Points</h3>
              <Clock className="w-4 h-4 text-primary" />
            </div>
            {isLoading ? (
              <Skeleton className="h-10 w-24" />
            ) : (
              <>
                <div className="text-3xl font-bold text-foreground">
                  {mockStats.globalLifetime.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground mt-2">All time earned</p>
              </>
            )}
          </Card>

          {/* Progress to Next Tier */}
          <Card className="p-6">
            <h3 className="text-sm font-medium text-muted-foreground mb-4">To Platinum</h3>
            {isLoading ? (
              <Skeleton className="h-4 w-full" />
            ) : (
              <>
                <div className="w-full bg-muted rounded-full h-2 mb-3">
                  <div
                    className="bg-primary h-2 rounded-full transition-all"
                    style={{ width: `${Math.min(progressPercent, 100)}%` }}
                  />
                </div>
                <p className="text-sm font-semibold text-foreground">
                  {Math.max(0, mockStats.nextTier - mockStats.globalBalance).toLocaleString()} left
                </p>
              </>
            )}
          </Card>
        </div>
      </div>

      {/* Slave Apps Stats */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <Zap className="w-5 h-5 text-primary" />
          Per-Slave Stats
        </h2>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Application</TableHead>
                <TableHead>Balance</TableHead>
                <TableHead>Tier</TableHead>
                <TableHead>Last Earned</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mockSlaveStats.map((slave) => (
                <TableRow key={slave.id}>
                  <TableCell className="font-medium">{slave.name}</TableCell>
                  <TableCell>
                    {isLoading ? (
                      <Skeleton className="h-4 w-16" />
                    ) : (
                      <span className="font-semibold">{slave.balance.toLocaleString()}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {isLoading ? (
                      <Skeleton className="h-6 w-16" />
                    ) : (
                      <Badge className={tierColors[slave.tier as keyof typeof tierColors]}>
                        {slave.tier}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {slave.lastEarned}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Recent History Table */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">Recent Activity (Last 20)</h2>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Source App</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mockHistory.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="text-sm font-medium">{item.source}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        item.type === 'earn'
                          ? 'bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100 border-green-300'
                          : 'bg-red-100 text-red-900 dark:bg-red-900 dark:text-red-100 border-red-300'
                      }
                    >
                      {item.type}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">{item.description}</TableCell>
                  <TableCell className="text-right font-semibold">
                    <span
                      className={
                        item.amount > 0
                          ? 'text-green-600 dark:text-green-400'
                          : 'text-red-600 dark:text-red-400'
                      }
                    >
                      {item.amount > 0 ? '+' : ''}{item.amount}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{item.date}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{item.time}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  )
}
