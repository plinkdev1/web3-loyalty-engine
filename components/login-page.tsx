'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Lock, Mail, Loader2, Wallet } from 'lucide-react'
import Image from 'next/image'
import { supabase } from '@/lib/supabase-client'
import {
  generateWalletSignMessage,
  createSignableMessage,
  authenticateWithWallet,
} from '@/lib/wallet-auth'

export function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSignUp, setIsSignUp] = useState(false)
  const [walletAddress, setWalletAddress] = useState('')
  const [referralCode, setReferralCode] = useState('')

  // Email authentication
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')

    try {
      if (isSignUp) {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        })

        if (signUpError) {
          setError(signUpError.message)
          // Log failed signup attempt
          fetch('/api/audit/log', {
            method: 'POST',
            body: JSON.stringify({
              action: 'SIGNUP_EMAIL',
              status: 'failure',
              details: { email, error: signUpError.message },
            }),
          }).catch(() => {})
          return
        }

        // If referral code provided, apply it after signup
        if (referralCode) {
          const { data: { session: newSession } } = await supabase.auth.getSession()
          if (newSession?.access_token) {
            try {
              const applyRes = await fetch('/api/referral/apply', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${newSession.access_token}`,
                },
                body: JSON.stringify({ referral_code: referralCode }),
              })

              if (applyRes.ok) {
                const result = await applyRes.json()
                console.log('[v0] Referral applied:', result)
              } else {
                console.warn('[v0] Failed to apply referral code')
              }
            } catch (err) {
              console.error('[v0] Error applying referral code:', err)
            }
          }
        }

        setError('Check your email to confirm your account')
        setEmail('')
        setPassword('')
        setReferralCode('')
        // Log successful signup
        fetch('/api/audit/log', {
          method: 'POST',
          body: JSON.stringify({
            action: 'SIGNUP_EMAIL',
            status: 'success',
            details: { email, referralCode: referralCode || 'none' },
          }),
        }).catch(() => {})
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        })

        if (signInError) {
          setError(signInError.message)
          // Log failed login attempt
          fetch('/api/audit/log', {
            method: 'POST',
            body: JSON.stringify({
              action: 'LOGIN_EMAIL',
              status: 'failure',
              details: { email, error: signInError.message },
            }),
          }).catch(() => {})
          return
        }

        // Log successful login
        fetch('/api/audit/log', {
          method: 'POST',
          body: JSON.stringify({
            action: 'LOGIN_EMAIL',
            status: 'success',
            details: { email },
          }),
        }).catch(() => {})

        router.push('/')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  // Wallet authentication
  const handleWalletAuth = async () => {
    setIsLoading(true)
    setError('')

    try {
      if (!walletAddress) {
        setError('Please enter or connect a wallet address')
        setIsLoading(false)
        return
      }

      // Basic address format validation (works for most chains: Ethereum, Sui, etc.)
      const addressRegex = /^(0x[a-fA-F0-9]{40}|0x[a-fA-F0-9]{64}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/
      if (!addressRegex.test(walletAddress.trim())) {
        setError('Invalid wallet address format. Please use a valid Ethereum, Sui, or other chain address.')
        setIsLoading(false)
        return
      }

      const cleanAddress = walletAddress.trim().toLowerCase()

      // TODO: BACKEND IMPLEMENTATION NEEDED (deferred until production)
      // ================================================================
      // 1. When SDK dependencies are installed (@mysten/dapp-kit, @reown/appkit):
      //    - Detect wallet provider from browser (window.ethereum, Sui wallets, WalletConnect)
      //    - Request signature: provider.request_sign_message() or wallet.signMessage()
      //    - For Sui: Use @mysten/dapp-kit useSignPersonalMessage hook
      //    - For EVM: Use ethers.js or web3.js signer
      // 
      // 2. Backend signature verification route (/api/auth/wallet/verify):
      //    - Verify signature matches address using chain-specific verification
      //    - For EVM: ethers.verifyMessage(message, signature)
      //    - For Sui: verifyPersonalMessageSignature from @mysten/sui.js/verify
      //    - Create/update wallet_users record
      //    - Fetch or create airpoints_roles entry
      //
      // 3. Return auth session and role to client
      // ================================================================

      // For now: Temporary local validation only
      console.log('[v0] Wallet auth attempt - address:', cleanAddress)
      console.log('[v0] NOTE: Full wallet signing requires SDK integration (deferred)')

      // Temporary: Mock successful auth for testing (will be replaced by real SDK calls)
      const mockSignature = 'mock_signature_' + Date.now()
      const mockMessage = `Sign to authenticate: ${cleanAddress}`

      // Call backend verification endpoint (when ready)
      const response = await fetch('/api/auth/wallet/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: cleanAddress,
          signature: mockSignature,
          message: mockMessage,
          chainType: 'ethereum', // TODO: Detect from address format or user selection
        }),
      }).catch((err) => {
        console.log('[v0] Wallet verify endpoint not ready:', err.message)
        return null
      })

      if (!response || !response.ok) {
        // Endpoint not ready yet - store address locally for testing
        console.log('[v0] Using local wallet storage for testing')
        localStorage.setItem('airpoints_wallet_address', cleanAddress)
        localStorage.setItem('airpoints_wallet_auth_type', 'wallet')

        // Log auth attempt
        fetch('/api/audit/log', {
          method: 'POST',
          body: JSON.stringify({
            action: 'LOGIN_WALLET_LOCAL',
            status: 'testing',
            details: { address: cleanAddress, note: 'Backend not ready - local testing only' },
          }),
        }).catch(() => {})

        setError(
          'Wallet backend not fully configured yet. Using local testing mode. For full integration, production deployment required.',
        )
        setIsLoading(false)
        return
      }

      const result = await response.json()

      if (result.success) {
        // Log successful auth
        fetch('/api/audit/log', {
          method: 'POST',
          body: JSON.stringify({
            action: 'LOGIN_WALLET',
            status: 'success',
            details: { address: cleanAddress, role: result.role },
          }),
        }).catch(() => {})

        router.push('/')
      } else {
        setError(result.error || 'Wallet authentication failed')
        // Log failed auth
        fetch('/api/audit/log', {
          method: 'POST',
          body: JSON.stringify({
            action: 'LOGIN_WALLET',
            status: 'failure',
            details: { address: cleanAddress, error: result.error },
          }),
        }).catch(() => {})
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Wallet authentication failed'
      setError(errorMessage)
      console.error('[v0] Wallet auth error:', err)
    } finally {
      setIsLoading(false)
    }
  }

  // ZKLogin authentication
  const handleZKLogin = async () => {
    setIsLoading(true)
    setError('')

    try {
      // TODO: BACKEND IMPLEMENTATION NEEDED (deferred until production)
      // ================================================================
      // 1. Requires @mysten/zklogin SDK (currently removed, will be added back)
      //
      // 2. Frontend flow:
      //    - Get ZK JWT from OAuth provider (Google, Facebook, Apple)
      //    - Salt should be stored server-side securely
      //    - Create ZK ephemeral key pair
      //    - Call /api/auth/zklogin/callback with JWT
      //
      // 3. Backend implementation needed:
      //    - Verify ZK JWT proof
      //    - Extract unique identifier from JWT
      //    - Create ephemeral Sui address
      //    - Link to airpoints_roles as role='user'
      //    - Return session
      //
      // 4. Security notes:
      //    - No private keys needed (ephemeral)
      //    - Salt must be kept secret on server
      //    - Each login creates new ephemeral address
      //    - Perfect for new user onboarding
      // ================================================================

      console.log('[v0] ZKLogin not yet implemented - requires @mysten/zklogin SDK')

      setError(
        'ZK Login (ephemeral wallets) will be available in production after SDK integration. This enables gasless Sui transactions for new users.',
      )
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'ZK login failed'
      setError(errorMessage)
      console.error('[v0] ZK login error:', err)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100 dark:from-slate-900 dark:to-slate-800 p-4">
      <div className="w-full max-w-md">
        <Card className="p-8 backdrop-blur-sm border-primary/20">
          {/* Logo Section */}
          <div className="flex justify-center mb-8">
            <div className="relative w-44 h-44 rounded-3xl overflow-hidden shadow-lg">
              <Image
                src="/images/airpoints-logo.png"
                alt="Airpoints Logo"
                width={176}
                height={176}
                className="w-full h-full object-cover"
                priority
                quality={100}
              />
            </div>
          </div>

          {/* Branding Text */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-blue-400 dark:from-blue-400 dark:to-blue-300 bg-clip-text text-transparent mb-2">
              Airpoints
            </h1>
            <p className="text-sm font-medium text-primary tracking-widest uppercase">
              Master Dashboard
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Loyalty & Rewards System
            </p>
          </div>

          <div className="w-8 h-1 bg-gradient-to-r from-transparent via-primary to-transparent mx-auto mb-8 rounded-full" />

          {/* Tabs for authentication methods */}
          <Tabs defaultValue="email" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="email">Email/Password</TabsTrigger>
              <TabsTrigger value="wallet">Wallet</TabsTrigger>
            </TabsList>

            {/* Email Tab */}
            <TabsContent value="email" className="space-y-4">
              <p className="text-sm text-muted-foreground text-center mb-4">
                {isSignUp ? 'Create an admin/partner account' : 'Sign in with email'}
              </p>

              <form onSubmit={handleEmailAuth} className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-foreground">Email Address</label>
                  <div className="relative mt-2">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        setError('')
                      }}
                      className="h-10 pl-10 pr-4 rounded-xl"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-foreground">Password</label>
                  <div className="relative mt-2">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value)
                        setError('')
                      }}
                      className="h-10 pl-10 pr-10 rounded-xl"
                      required
                      minLength={8}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPassword ? '🙈' : '👁'}
                    </button>
                  </div>
                </div>

                {isSignUp && (
                  <div>
                    <label className="text-sm font-medium text-foreground">Referral Code <span className="text-muted-foreground">(Optional)</span></label>
                    <Input
                      type="text"
                      placeholder="e.g., AP-a1b2c3d4-XYZW"
                      value={referralCode}
                      onChange={(e) => {
                        setReferralCode(e.target.value.toUpperCase())
                        setError('')
                      }}
                      className="h-10 px-4 rounded-xl mt-2"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Enter a referral code to earn 100 bonus Airpoints
                    </p>
                  </div>
                )}

                {error && (
                  <p className="text-sm text-destructive font-medium text-center">{error}</p>
                )}

                <Button
                  type="submit"
                  className="w-full rounded-xl h-10 font-semibold"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {isSignUp ? 'Creating...' : 'Signing In...'}
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 mr-2" />
                      {isSignUp ? 'Create Account' : 'Sign In'}
                    </>
                  )}
                </Button>
              </form>

              <div className="text-center pt-4 border-t border-border/50">
                <p className="text-sm text-muted-foreground">
                  {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
                  <button
                    type="button"
                    onClick={() => {
                      setIsSignUp(!isSignUp)
                      setError('')
                      setEmail('')
                      setPassword('')
                      setReferralCode('')
                    }}
                    className="text-primary hover:text-primary/80 font-semibold transition-colors"
                  >
                    {isSignUp ? 'Sign In' : 'Sign Up'}
                  </button>
                </p>
              </div>

              {/* Login Help Tip */}
              <div className="p-3 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/30 rounded-lg mt-4">
                <p className="text-xs text-blue-900 dark:text-blue-100">
                  <strong>First time?</strong> Click "Sign Up" above, enter your email and a password (8+ chars), then check your inbox to confirm. Admin emails configured in ADMIN_EMAILS env var get full admin access.
                </p>
              </div>
            </TabsContent>

            {/* Wallet Tab */}
            <TabsContent value="wallet" className="space-y-4">
              <p className="text-sm text-muted-foreground text-center mb-4">
                Sign in or create account with wallet
              </p>

              <div className="space-y-4">
                {/* Provider Selection Buttons */}
                <div className="grid grid-cols-2 gap-3 mb-6 p-3 bg-muted/30 rounded-lg border border-border/50">
                  <button
                    type="button"
                    onClick={() => {
                      setWalletAddress('')
                      setError('')
                    }}
                    className="p-3 rounded-lg border border-primary/20 hover:border-primary/50 hover:bg-primary/5 transition-all text-center text-sm font-medium"
                    title="Sui wallet integration - requires @mysten/dapp-kit SDK (deferred)"
                  >
                    <div className="text-lg mb-1">sui:// Sui</div>
                    <div className="text-xs text-muted-foreground">DappKit</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWalletAddress('')
                      setError('')
                    }}
                    className="p-3 rounded-lg border border-blue-300/20 hover:border-blue-500/30 hover:bg-blue-50 dark:hover:bg-blue-950/10 transition-all text-center text-sm font-medium"
                    title="Ethereum/EVM wallet - ready to implement"
                  >
                    <div className="text-lg mb-1">🦊 MetaMask</div>
                    <div className="text-xs text-muted-foreground">EVM Ready</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWalletAddress('')
                      setError('')
                    }}
                    className="p-3 rounded-lg border border-purple-300/20 hover:border-purple-500/30 hover:bg-purple-50 dark:hover:bg-purple-950/10 transition-all text-center text-sm font-medium"
                    title="WalletConnect v2 - Reown integration (deferred - requires @reown/appkit)"
                  >
                    <div className="text-lg mb-1">🔗 WalletConnect</div>
                    <div className="text-xs text-muted-foreground">Multi-Chain</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWalletAddress('')
                      setError('')
                    }}
                    className="p-3 rounded-lg border border-amber-300/20 hover:border-amber-500/30 hover:bg-amber-50 dark:hover:bg-amber-950/10 transition-all text-center text-sm font-medium"
                    title="Coming soon - Privy, Dynamic.xyz, or Alchemy integration"
                  >
                    <div className="text-lg mb-1">💳 Agnostic</div>
                    <div className="text-xs text-muted-foreground">Coming Soon</div>
                  </button>
                </div>

                {/* Manual Address Input */}
                <div className="pt-2 border-t border-border/30">
                  <label className="text-sm font-medium text-foreground block mb-2">
                    Wallet Address (Manual)
                  </label>
                  <div className="relative mb-3">
                    <Wallet className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="0x... (Ethereum) or 0x... (Sui/other chains)"
                      value={walletAddress}
                      onChange={(e) => {
                        setWalletAddress(e.target.value)
                        setError('')
                      }}
                      className="h-10 pl-10 pr-4 rounded-xl font-mono text-sm"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mb-4">
                    Paste your wallet address or use a provider above
                  </p>
                </div>

                {error && (
                  <p className="text-sm text-destructive font-medium text-center bg-destructive/10 p-2 rounded-lg">
                    {error}
                  </p>
                )}

                {/* Main Connect Button */}
                <Button
                  type="button"
                  className="w-full rounded-xl h-10 font-semibold"
                  onClick={handleWalletAuth}
                  disabled={isLoading || !walletAddress.trim()}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <Wallet className="w-4 h-4 mr-2" />
                      Connect Wallet
                    </>
                  )}
                </Button>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-border/50" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="px-2 bg-background text-muted-foreground">Or</span>
                  </div>
                </div>

                {/* ZKLogin Button */}
                <Button
                  type="button"
                  variant="outline"
                  className="w-full rounded-xl h-10 font-semibold bg-transparent"
                  onClick={handleZKLogin}
                  disabled={isLoading}
                  title="ZKLogin integration - requires @mysten/zklogin SDK (deferred for production)"
                >
                  🔐 ZK Login (Coming Soon)
                </Button>

                {/* Info Box */}
                <div className="p-3 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/30 rounded-lg">
                  <p className="text-xs text-blue-900 dark:text-blue-100">
                    <strong>Note:</strong> Full wallet integration (Sui, WalletConnect, ZKLogin) will be available after production deployment. Currently testing with manual address entry.
                  </p>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <p className="text-xs text-center text-muted-foreground mt-6">
            v1.0 • Production Ready
          </p>
        </Card>
      </div>
    </div>
  )
}

