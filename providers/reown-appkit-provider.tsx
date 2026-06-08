'use client'

import React from 'react'

// Placeholder: Reown AppKit provider
// Will be fully implemented when @reown/appkit dependencies are installed
// For now, just pass through children

interface ReownAppKitProviderProps {
  children: React.ReactNode
}

let appKitInstance: any = null

const getAppKit = () => {
  // TODO: Initialize AppKit when @reown/appkit is installed
  // if (!appKitInstance && typeof window !== 'undefined') {
  //   const networks = [SuiMainnet, SuiTestnet]
  //   const adapter = suiAdapter({ projectId, networks })
  //   appKitInstance = createAppKit({ projectId, adapters: [adapter], ... })
  // }
  return appKitInstance
}

export function ReownAppKitProvider({ children }: ReownAppKitProviderProps) {
  React.useEffect(() => {
    // Initialize AppKit on mount (when dependencies available)
    getAppKit()
  }, [])

  return <>{children}</>
}

export const useReownAppKit = () => {
  return getAppKit()
}

