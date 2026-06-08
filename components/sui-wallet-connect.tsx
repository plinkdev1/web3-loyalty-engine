'use client'

import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Loader2, Wallet } from 'lucide-react'

interface SuiWalletConnectProps {
  onConnect?: (address: string) => void
  onError?: (error: string) => void
}

export function SuiWalletConnect({ onConnect, onError }: SuiWalletConnectProps) {
  const [isPending, setIsPending] = useState(false)

  const handleConnect = async () => {
    setIsPending(true)
    try {
      // TODO: Implement Sui wallet connection when @mysten/dapp-kit is installed
      onError?.('Sui wallet connection not yet available - install @mysten/dapp-kit')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Connection failed'
      onError?.(message)
    } finally {
      setIsPending(false)
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground text-center">
        Connect your Sui wallet to authenticate
      </p>
      <Button
        onClick={handleConnect}
        disabled={isPending}
        className="w-full rounded-xl h-10 font-semibold"
      >
        {isPending ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            Connecting...
          </>
        ) : (
          <>
            <Wallet className="w-4 h-4 mr-2" />
            Connect Sui Wallet
          </>
        )}
      </Button>
      <p className="text-xs text-muted-foreground text-center">
        Sui wallet integration coming soon
      </p>
    </div>
  )
}

