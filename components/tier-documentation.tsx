'use client'

import React, { useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card } from '@/components/ui/card'
import { AlertCircle, BookOpen, Users, HelpCircle, Copy, Check } from 'lucide-react'

export function TierDocumentation() {
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text)
    setCopiedCode(id)
    setTimeout(() => setCopiedCode(null), 2000)
  }

  return (
    <div className="w-full space-y-6">
      <Card className="p-6 bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
        <h1 className="text-3xl font-bold mb-2">Tier Progression Documentation</h1>
        <p className="text-muted-foreground">Learn how to use Airpoints tiers to grow your rewards and unlock exclusive benefits.</p>
      </Card>

      <Tabs defaultValue="user" className="w-full">
        <TabsList className="grid w-full grid-cols-3 gap-2">
          <TabsTrigger value="user" className="flex items-center gap-2">
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">User Guide</span>
          </TabsTrigger>
          <TabsTrigger value="partner" className="flex items-center gap-2">
            <Users className="w-4 h-4" />
            <span className="hidden sm:inline">Partner API</span>
          </TabsTrigger>
          <TabsTrigger value="faq" className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4" />
            <span className="hidden sm:inline">FAQ</span>
          </TabsTrigger>
        </TabsList>

        {/* User Guide Tab */}
        <TabsContent value="user" className="space-y-4">
          <Card className="p-6">
            <h2 className="text-2xl font-bold mb-4">Understanding Your Tier</h2>
            
            <div className="space-y-4">
              {/* Tier Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="px-4 py-2 text-left">Tier</th>
                      <th className="px-4 py-2 text-left">Points</th>
                      <th className="px-4 py-2 text-left">Multiplier</th>
                      <th className="px-4 py-2 text-left">Key Perks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    <tr className="hover:bg-muted/50">
                      <td className="px-4 py-2 font-semibold text-amber-600">🥉 Bronze</td>
                      <td className="px-4 py-2">0+</td>
                      <td className="px-4 py-2">1.0x</td>
                      <td className="px-4 py-2">Standard quests & events</td>
                    </tr>
                    <tr className="hover:bg-muted/50">
                      <td className="px-4 py-2 font-semibold text-slate-400">🥈 Silver</td>
                      <td className="px-4 py-2">1,000+</td>
                      <td className="px-4 py-2">1.1x</td>
                      <td className="px-4 py-2">+10% bonus, priority support</td>
                    </tr>
                    <tr className="hover:bg-muted/50">
                      <td className="px-4 py-2 font-semibold text-yellow-600">🏆 Gold</td>
                      <td className="px-4 py-2">5,000+</td>
                      <td className="px-4 py-2">1.2x</td>
                      <td className="px-4 py-2">+20% bonus, VIP events, monthly rewards</td>
                    </tr>
                    <tr className="hover:bg-muted/50">
                      <td className="px-4 py-2 font-semibold text-purple-600">💎 Platinum</td>
                      <td className="px-4 py-2">25,000+</td>
                      <td className="px-4 py-2">1.5x</td>
                      <td className="px-4 py-2">+50% bonus, account manager, weekly rewards</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
                <h3 className="font-semibold mb-2">How Multipliers Work</h3>
                <p className="text-sm mb-3">Your multiplier is automatically applied to all Airpoints you earn:</p>
                <code className="text-xs bg-white dark:bg-slate-900 p-3 rounded block border border-blue-200 dark:border-blue-800">
                  Quest Reward: 100 points<br/>
                  Your Tier: Silver (1.1x multiplier)<br/>
                  You Earn: 100 × 1.1 = 110 points
                </code>
              </div>

              <div>
                <h3 className="font-semibold mb-2">How to Tier Up</h3>
                <ol className="space-y-2 ml-4 list-decimal text-sm">
                  <li>Earn Points - Complete quests and events</li>
                  <li>Check Progress - View your progress bar in Dashboard → Tiers</li>
                  <li>Automatic Upgrade - You tier up automatically at thresholds</li>
                  <li>Unlock Perks - Your new tier perks appear immediately</li>
                </ol>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-2xl font-bold mb-4">FAQ</h2>
            <div className="space-y-3 text-sm">
              <div>
                <p className="font-semibold text-base mb-1">Will I lose my tier if my balance drops?</p>
                <p className="text-muted-foreground">No. Once you reach a tier, you keep it forever. Your tier only upgrades, never downgrades.</p>
              </div>
              <div>
                <p className="font-semibold text-base mb-1">What's the difference between Airpoints and Galxe points?</p>
                <p className="text-muted-foreground">Airpoints is our internal reward system. Galxe points are from Galxe quests. When you complete a Galxe quest, you earn Airpoints on our platform (separate system).</p>
              </div>
              <div>
                <p className="font-semibold text-base mb-1">Can I trade my tier for cash?</p>
                <p className="text-muted-foreground">Tiers are progression milestones, not tradeable. However, you can redeem Airpoints for rewards through our marketplace.</p>
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* Partner Integration Tab */}
        <TabsContent value="partner" className="space-y-4">
          <Card className="p-6">
            <h2 className="text-2xl font-bold mb-4">Partner Integration Guide</h2>
            
            <div className="space-y-6">
              <div>
                <h3 className="font-semibold mb-3 text-lg">Get User Tier Progress</h3>
                <div className="bg-slate-900 text-slate-100 p-4 rounded-lg font-mono text-xs overflow-x-auto mb-2">
                  <div>GET /api/tier/progress</div>
                  <div className="text-slate-400">Authorization: Bearer YOUR_API_KEY</div>
                </div>
                <button
                  onClick={() => copyToClipboard('GET /api/tier/progress\nAuthorization: Bearer YOUR_API_KEY', 'api-1')}
                  className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 flex items-center gap-1"
                >
                  {copiedCode === 'api-1' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedCode === 'api-1' ? 'Copied!' : 'Copy'}
                </button>
              </div>

              <div>
                <h3 className="font-semibold mb-3 text-lg">Response Example</h3>
                <div className="bg-slate-900 text-slate-100 p-4 rounded-lg font-mono text-xs overflow-x-auto">
                  <code>{`{
  "current_tier": "Silver",
  "balance": 1500,
  "progress_to_next_tier": 3500,
  "progress_percentage": 30,
  "multiplier": 1.1,
  "unlocked_perks": [
    {
      "id": "perk-123",
      "name": "Silver Boost",
      "feature_flag": "tier_silver_boost",
      "perk_value": { "multiplier": 1.1 }
    }
  ]
}`}</code>
                </div>
              </div>

              <div>
                <h3 className="font-semibold mb-3 text-lg">Feature Gating Example</h3>
                <div className="bg-slate-900 text-slate-100 p-4 rounded-lg font-mono text-xs overflow-x-auto">
                  <code>{`if (tierData.current_tier === 'Platinum') {
  // Show exclusive feature
  renderExclusiveFeature()
} else {
  // Show upgrade CTA
  renderUpgradePrompt(
    tierData.progress_to_next_tier
  )
}`}</code>
                </div>
              </div>

              <div className="bg-amber-50 dark:bg-amber-950 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
                <p className="text-sm"><strong>Rate Limits:</strong> 60 requests/min, 10,000 requests/day</p>
                <p className="text-sm mt-2"><strong>Support:</strong> integrate@airpoints.io</p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-2xl font-bold mb-4">Partner Onboarding Checklist</h2>
            <ul className="space-y-2 text-sm">
              <li className="flex items-start gap-2">
                <input type="checkbox" className="mt-1" />
                <span>Received Airpoints API key</span>
              </li>
              <li className="flex items-start gap-2">
                <input type="checkbox" className="mt-1" />
                <span>Tested /api/tier/progress endpoint with test user</span>
              </li>
              <li className="flex items-start gap-2">
                <input type="checkbox" className="mt-1" />
                <span>Implemented tier status display in your app</span>
              </li>
              <li className="flex items-start gap-2">
                <input type="checkbox" className="mt-1" />
                <span>Added tier-based feature gating (if applicable)</span>
              </li>
              <li className="flex items-start gap-2">
                <input type="checkbox" className="mt-1" />
                <span>Set up monitoring/alerts for API failures</span>
              </li>
              <li className="flex items-start gap-2">
                <input type="checkbox" className="mt-1" />
                <span>Notified users of tier benefits</span>
              </li>
            </ul>
          </Card>
        </TabsContent>

        {/* FAQ Tab */}
        <TabsContent value="faq" className="space-y-4">
          <Card className="p-6">
            <h2 className="text-2xl font-bold mb-4">Frequently Asked Questions</h2>
            <div className="space-y-4">
              {[
                { q: "How often do I earn rewards?", a: "You earn Airpoints every time you complete a quest, participate in an event, or claim your daily reward. There's no limit to how much you can earn." },
                { q: "What happens if I reach multiple tiers on the same day?", a: "You'll tier up to your highest tier immediately and unlock all perks for that tier." },
                { q: "Can I see my tier progression history?", a: "Yes! Navigate to Dashboard → Tiers to see your complete tier upgrade history." },
                { q: "Do perks stack across tiers?", a: "Yes! When you reach a new tier, you keep all previous tier perks plus new ones for your current tier." },
                { q: "What if I want to downgrade my tier?", a: "Tiers only go up! You can't downgrade. If you want fewer features, consider a different account level in Premium settings." },
                { q: "How do I contact support about my tier?", a: "You can reach our support team at support@airpoints.io or use the chat feature in your dashboard." },
              ].map((item, i) => (
                <div key={i} className="pb-4 border-b last:border-b-0">
                  <h3 className="font-semibold mb-2 text-base">{item.q}</h3>
                  <p className="text-muted-foreground text-sm">{item.a}</p>
                </div>
              ))}
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      <Card className="p-4 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800">
        <p className="text-xs text-muted-foreground">
          Need help? Contact us at support@airpoints.io or visit docs.airpoints.io
        </p>
      </Card>
    </div>
  )
}
