'use client'

import React from 'react'
import { Card } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AlertCircle, CheckCircle2, Copy, ExternalLink, MessageSquare, BookOpen, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function ConvertDocumentation() {
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null)

  const copyToClipboard = (code: string, id: string) => {
    navigator.clipboard.writeText(code)
    setCopiedCode(id)
    setTimeout(() => setCopiedCode(null), 2000)
  }

  return (
    <div className="space-y-6">
      <Tabs defaultValue="user" className="w-full">
        <TabsList className="grid w-full gap-2 mb-6 md:flex">
          <TabsTrigger value="user" className="flex items-center gap-2">
            <BookOpen className="w-4 h-4" />
            User Guide
          </TabsTrigger>
          <TabsTrigger value="partner" className="flex items-center gap-2">
            <Zap className="w-4 h-4" />
            Partner Integration
          </TabsTrigger>
          <TabsTrigger value="faq" className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4" />
            FAQ
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: USER GUIDE */}
        <TabsContent value="user" className="space-y-6">
          <Card className="p-6 bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/30 border-blue-200 dark:border-blue-800">
            <h2 className="text-2xl font-bold text-blue-900 dark:text-blue-100 mb-3 flex items-center gap-2">
              <BookOpen className="w-6 h-6" />
              How to Convert Airpoints to $ATLAS
            </h2>
            <p className="text-blue-700 dark:text-blue-300">
              Convert your Airpoints to blockchain tokens and expand your crypto portfolio
            </p>
          </Card>

          {/* Step 1 */}
          <Card className="p-6">
            <div className="flex items-start gap-4">
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-600 dark:bg-blue-700 text-white font-bold flex-shrink-0">
                1
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Navigate to Convert Tab</h3>
                <p className="text-gray-600 dark:text-gray-400 mb-3">
                  Open your Airpoints Master Dashboard and click the <strong>Convert</strong> tab from the main navigation.
                </p>
                <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-lg text-sm text-gray-700 dark:text-gray-300">
                  📍 Dashboard → Convert Tab (between Tiers and Premium)
                </div>
              </div>
            </div>
          </Card>

          {/* Step 2 */}
          <Card className="p-6">
            <div className="flex items-start gap-4">
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-600 dark:bg-blue-700 text-white font-bold flex-shrink-0">
                2
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Select Token & Amount</h3>
                <p className="text-gray-600 dark:text-gray-400 mb-3">
                  Choose your preferred token from the dropdown (currently $ATLAS) and enter the number of Airpoints you want to convert.
                </p>
                <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-lg space-y-2 mb-3">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Quick Buttons:</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Use 10%, 25%, 50%, or 100% buttons to quickly set common amounts.</p>
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  <p><strong>Min:</strong> 100 Airpoints</p>
                  <p><strong>Max:</strong> 50,000 Airpoints</p>
                </div>
              </div>
            </div>
          </Card>

          {/* Step 3 */}
          <Card className="p-6">
            <div className="flex items-start gap-4">
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-600 dark:bg-blue-700 text-white font-bold flex-shrink-0">
                3
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Preview Conversion</h3>
                <p className="text-gray-600 dark:text-gray-400 mb-3">
                  Click <strong>Preview Conversion</strong> to see the fee breakdown, final amount, and completion time.
                </p>
                <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg border border-green-200 dark:border-green-800 space-y-2">
                  <p className="font-semibold text-green-900 dark:text-green-100">What You'll See:</p>
                  <ul className="text-sm text-green-800 dark:text-green-300 space-y-1 ml-4">
                    <li>• Airpoints you'll pay</li>
                    <li>• Conversion fee (based on your tier)</li>
                    <li>• Tokens you'll receive</li>
                    <li>• Your available balance</li>
                  </ul>
                </div>
              </div>
            </div>
          </Card>

          {/* Step 4 */}
          <Card className="p-6">
            <div className="flex items-start gap-4">
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-green-600 dark:bg-green-700 text-white font-bold flex-shrink-0">
                4
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Confirm & Convert</h3>
                <p className="text-gray-600 dark:text-gray-400 mb-3">
                  Click <strong>Convert Now</strong>, review the confirmation modal, and click <strong>Confirm & Convert</strong> to finalize.
                </p>
                <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded-lg border border-yellow-200 dark:border-yellow-800 flex gap-3">
                  <AlertCircle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-yellow-700 dark:text-yellow-300">
                    <strong>Important:</strong> Conversions cannot be undone! Please review all details before confirming.
                  </p>
                </div>
              </div>
            </div>
          </Card>

          {/* Fees Info */}
          <Card className="p-6 bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/30 dark:to-purple-800/30 border-purple-200 dark:border-purple-800">
            <h3 className="text-lg font-bold text-purple-900 dark:text-purple-100 mb-4">Tier-Based Fee Structure</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { tier: 'Bronze', fee: '3%', color: 'orange' },
                { tier: 'Silver', fee: '2%', color: 'gray' },
                { tier: 'Gold', fee: '1%', color: 'yellow' },
                { tier: 'Platinum', fee: '0%', color: 'purple' },
              ].map(item => (
                <div key={item.tier} className={`p-3 rounded-lg bg-white dark:bg-slate-800 border-l-4 border-${item.color}-500`}>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.tier}</p>
                  <p className="text-lg font-bold text-slate-900 dark:text-white">{item.fee}</p>
                </div>
              ))}
            </div>
            <p className="text-sm text-purple-700 dark:text-purple-300 mt-4">
              💡 <strong>Upgrade your tier</strong> to reduce conversion fees and unlock exclusive perks!
            </p>
          </Card>
        </TabsContent>

        {/* TAB 2: PARTNER INTEGRATION */}
        <TabsContent value="partner" className="space-y-6">
          <Card className="p-6 bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/30 border-blue-200 dark:border-blue-800">
            <h2 className="text-2xl font-bold text-blue-900 dark:text-blue-100 mb-3 flex items-center gap-2">
              <Zap className="w-6 h-6" />
              Partner Integration Guide
            </h2>
            <p className="text-blue-700 dark:text-blue-300">
              Integrate your token with Airpoints' conversion system
            </p>
          </Card>

          {/* Quick Start */}
          <Card className="p-6">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Quick Start</h3>
            <div className="space-y-3">
              <div className="flex gap-3">
                <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">1. Submit Token Request</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Email partnerships@airpoints.io with token details</p>
                </div>
              </div>
              <div className="flex gap-3">
                <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">2. Get Verified</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Team reviews and approves your token</p>
                </div>
              </div>
              <div className="flex gap-3">
                <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">3. Activate</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Token added to Airpoints conversion system</p>
                </div>
              </div>
              <div className="flex gap-3">
                <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">4. Monitor</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Access partner dashboard with real-time analytics</p>
                </div>
              </div>
            </div>
          </Card>

          {/* API Examples */}
          <Card className="p-6">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">API Examples</h3>
            
            <div className="space-y-4">
              {/* Conversion Preview */}
              <div>
                <p className="font-semibold text-slate-900 dark:text-white mb-2">GET Conversion Preview</p>
                <div className="relative bg-slate-900 dark:bg-slate-950 p-4 rounded-lg">
                  <pre className="text-xs text-green-400 overflow-x-auto">
{`POST /api/convert/preview
Authorization: Bearer {token}
Content-Type: application/json

{
  "airpoints_amount": 1000,
  "token_id": "atlas-123"
}`}
                  </pre>
                  <button
                    onClick={() => copyToClipboard('POST /api/convert/preview\nAuthorization: Bearer {token}\nContent-Type: application/json\n\n{\n  "airpoints_amount": 1000,\n  "token_id": "atlas-123"\n}', 'preview-1')}
                    className="absolute top-2 right-2 p-2 hover:bg-slate-700 rounded transition-colors"
                  >
                    <Copy className="w-4 h-4 text-white" />
                  </button>
                </div>
              </div>

              {/* Execute Conversion */}
              <div>
                <p className="font-semibold text-slate-900 dark:text-white mb-2">Execute Conversion</p>
                <div className="relative bg-slate-900 dark:bg-slate-950 p-4 rounded-lg">
                  <pre className="text-xs text-green-400 overflow-x-auto">
{`POST /api/convert/execute
Authorization: Bearer {token}

{
  "airpoints_amount": 1000,
  "token_id": "atlas-123",
  "wallet_address": "0x..."
}`}
                  </pre>
                  <button
                    onClick={() => copyToClipboard('POST /api/convert/execute\nAuthorization: Bearer {token}\n\n{\n  "airpoints_amount": 1000,\n  "token_id": "atlas-123",\n  "wallet_address": "0x..."\n}', 'execute-1')}
                    className="absolute top-2 right-2 p-2 hover:bg-slate-700 rounded transition-colors"
                  >
                    <Copy className="w-4 h-4 text-white" />
                  </button>
                </div>
              </div>
            </div>
          </Card>

          {/* Revenue Model */}
          <Card className="p-6 bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/30 dark:to-green-800/30 border-green-200 dark:border-green-800">
            <h3 className="text-lg font-bold text-green-900 dark:text-green-100 mb-4">Revenue Sharing</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center p-3 bg-white dark:bg-slate-800 rounded-lg">
                <span className="font-semibold text-slate-900 dark:text-white">Airpoints (70%)</span>
                <span className="text-lg font-bold text-green-600 dark:text-green-400">14 AP</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-white dark:bg-slate-800 rounded-lg">
                <span className="font-semibold text-slate-900 dark:text-white">Your Project (30%)</span>
                <span className="text-lg font-bold text-blue-600 dark:text-blue-400">6 AP</span>
              </div>
              <p className="text-sm text-green-700 dark:text-green-300 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <strong>Example:</strong> From a 2% fee on 1000 AP (20 AP fee), you earn 6 AP per conversion
              </p>
            </div>
          </Card>
        </TabsContent>

        {/* TAB 3: FAQ */}
        <TabsContent value="faq" className="space-y-4">
          <Card className="p-6 bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/30 border-blue-200 dark:border-blue-800">
            <h2 className="text-2xl font-bold text-blue-900 dark:text-blue-100 mb-2 flex items-center gap-2">
              <MessageSquare className="w-6 h-6" />
              Frequently Asked Questions
            </h2>
          </Card>

          {/* FAQ Item 1 */}
          <FAQItem
            question="Is my conversion reversible?"
            answer="No, once confirmed, conversions are permanent. You cannot convert $ATLAS back to Airpoints. Please review your conversion carefully before confirming."
          />

          {/* FAQ Item 2 */}
          <FAQItem
            question="How long does a conversion take?"
            answer="Typically 15-60 seconds from submission to completion. You'll see status updates in real-time. Check your conversion history to track the progress."
          />

          {/* FAQ Item 3 */}
          <FAQItem
            question="What if my conversion fails?"
            answer="If a conversion fails, your Airpoints are refunded automatically. You'll see the error reason in your conversion history. You can retry immediately without penalties."
          />

          {/* FAQ Item 4 */}
          <FAQItem
            question="Why am I paying a conversion fee?"
            answer="Fees cover blockchain transaction costs (gas), platform infrastructure, payment processing, and token distribution. Higher tiers have reduced fees - Platinum users get 0% fees!"
          />

          {/* FAQ Item 5 */}
          <FAQItem
            question="Which blockchain is $ATLAS on?"
            answer="Currently $ATLAS is on Sui testnet (development). Future versions may support Sui mainnet and other blockchains. You can view contract details in your My Tokens section."
          />

          {/* FAQ Item 6 */}
          <FAQItem
            question="Can I transfer my $ATLAS to other wallets?"
            answer="Yes, your $ATLAS is a standard token. You can transfer it using any Sui-compatible wallet. Just ensure you have permission/access to the destination address."
          />

          {/* FAQ Item 7 */}
          <FAQItem
            question="I'm getting an error - what should I do?"
            answer="Check your internet connection, ensure sufficient balance, and verify your wallet address. For persistent issues, contact support@airpoints.io with your conversion ID."
          />
        </TabsContent>
      </Tabs>

      {/* Support Footer */}
      <Card className="p-6 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-3">Need Help?</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex gap-3">
            <MessageSquare className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0" />
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">User Support</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">support@airpoints.io</p>
            </div>
          </div>
          <div className="flex gap-3">
            <Zap className="w-5 h-5 text-purple-600 dark:text-purple-400 flex-shrink-0" />
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">Partner Support</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">partnerships@airpoints.io</p>
            </div>
          </div>
          <div className="flex gap-3">
            <ExternalLink className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0" />
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">Discord Community</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">discord.gg/airpoints</p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}

// FAQ Item Component
function FAQItem({ question, answer }: { question: string; answer: string }) {
  const [isOpen, setIsOpen] = React.useState(false)

  return (
    <Card className="p-4 hover:border-blue-300 dark:hover:border-blue-700 transition-colors cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-semibold text-slate-900 dark:text-white">{question}</h4>
        <span className="text-xl text-slate-500 dark:text-slate-400 flex-shrink-0">{isOpen ? '−' : '+'}</span>
      </div>
      {isOpen && (
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-3 pt-3 border-t border-slate-200 dark:border-slate-700">
          {answer}
        </p>
      )}
    </Card>
  )
}
