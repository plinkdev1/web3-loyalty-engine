'use client'

import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Trophy, Medal, Award, Loader2, TrendingUp } from 'lucide-react'
import { authedFetch } from '@/lib/authed-fetch'

interface LeaderboardEntry {
  id: string
  user_id: string
  rank: number
  total_points: number
  tier: string
  earnings_this_month: number
  days_streak: number
  display_name: string
  updated_at: string
}

interface UserRank extends LeaderboardEntry {
  percentile: number | null
}

const RANK_ICONS = [
  <Trophy key="1" className="h-5 w-5 text-yellow-500" />,
  <Medal key="2" className="h-5 w-5 text-slate-400" />,
  <Award key="3" className="h-5 w-5 text-amber-600" />,
]

const TIER_COLORS: Record<string, string> = {
  pro_plus: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  pro: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  free: 'bg-muted text-muted-foreground',
}

export function LeaderboardPanel() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])
  const [userRank, setUserRank] = useState<UserRank | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        const [topRes, rankRes] = await Promise.all([
          authedFetch('/api/leaderboards/top?limit=100'),
          authedFetch('/api/leaderboards/user-rank'),
        ])
        if (topRes.ok) {
          const data = await topRes.json()
          setEntries(data.entries || [])
        }
        if (rankRes.ok) {
          const data = await rankRes.json()
          setUserRank(data.rank ? data : null)
        }
      } catch (err) {
        setError('Failed to load leaderboard. Please log in.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <Card className="p-6 text-center text-muted-foreground">{error}</Card>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold">Leaderboards</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Top Airpoints earners across the platform
        </p>
      </div>

      <Tabs defaultValue="global">
        <TabsList>
          <TabsTrigger value="global">Global Rankings</TabsTrigger>
          <TabsTrigger value="rank">Your Position</TabsTrigger>
        </TabsList>

        <TabsContent value="global" className="mt-4 space-y-2">
          {entries.length === 0 ? (
            <Card className="p-6 text-center text-muted-foreground">
              No entries yet. Start earning to appear here!
            </Card>
          ) : (
            entries.map((entry, i) => (
              <Card key={entry.id} className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 flex justify-center">
                    {i < 3 ? RANK_ICONS[i] : (
                      <span className="text-sm font-bold text-muted-foreground">#{i + 1}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold truncate">{entry.display_name}</span>
                      <Badge className={`text-xs ${TIER_COLORS[entry.tier] || TIER_COLORS.free}`}>
                        {entry.tier.replace('_', ' ')}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                      <span>{entry.days_streak} day streak</span>
                      <span>+{(entry.earnings_this_month || 0).toLocaleString()} this month</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold">{entry.total_points.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">Airpoints</p>
                  </div>
                </div>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="rank" className="mt-4">
          {userRank ? (
            <div className="space-y-4">
              <Card className="p-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Global Rank</p>
                    <p className="text-3xl font-bold text-primary">#{userRank.rank}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Total Points</p>
                    <p className="text-3xl font-bold">{userRank.total_points.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">This Month</p>
                    <p className="text-3xl font-bold text-green-600">
                      +{(userRank.earnings_this_month || 0).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Top Percentile</p>
                    <p className="text-3xl font-bold text-blue-600">
                      {userRank.percentile != null ? `${userRank.percentile}%` : '-'}
                    </p>
                  </div>
                </div>
              </Card>
              <Card className="p-4 flex items-center gap-3 text-sm text-muted-foreground">
                <TrendingUp className="h-4 w-4 text-primary" />
                Keep earning daily to climb the rankings. Staking and quest completions give the biggest boosts.
              </Card>
            </div>
          ) : (
            <Card className="p-6 text-center text-muted-foreground">
              You are not yet ranked. Earn Airpoints to appear on the leaderboard.
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
