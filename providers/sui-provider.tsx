'use client'

import React from 'react'

// Placeholder: Sui DappKit provider
// Will be fully implemented when @mysten/dapp-kit is installed in production
// For now, just pass through children

interface SuiProviderProps {
  children: React.ReactNode
}

export function SuiProvider({ children }: SuiProviderProps) {
  // TODO: Wrap with SuiClientProvider once @mysten/dapp-kit dependencies are available
  // const networks = {
  //   testnet: { url: getFullnodeUrl('testnet') },
  //   mainnet: { url: getFullnodeUrl('mainnet') },
  //   devnet: { url: getFullnodeUrl('devnet') },
  // }
  // return <SuiClientProvider networks={networks} defaultNetwork="testnet">{children}</SuiClientProvider>

  return <>{children}</>
}

