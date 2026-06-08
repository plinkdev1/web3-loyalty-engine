// Placeholder: Wallet Connect / Reown configuration
// Will be fully implemented when @reown/appkit dependencies are installed

export const PROJECT_ID = process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID || 'airpoints-sui'

export const networks: any[] = []
// TODO: Import and add networks when @reown/appkit is installed
// import { SuiMainnet, SuiTestnet } from '@reown/appkit/networks'
// export const networks = [SuiMainnet, SuiTestnet]

export const suitAdapter: any = null
// TODO: Create suiAdapter when @reown/appkit-adapter-sui is installed

export const appKitConfig: any = {
  projectId: PROJECT_ID,
  metadata: {
    name: 'Airpoints Master Dashboard',
    description: 'Loyalty & Rewards System with Multi-Chain Wallet Support',
    url: typeof window !== 'undefined' ? window.location.origin : 'https://airpoints.app',
    icons: ['https://airpoints.app/images/airpoints-logo.png'],
  },
}

export const walletConnectOptions: any = {
  projectId: PROJECT_ID,
  metadata: appKitConfig.metadata,
}

export const initializeAppKit = () => {
  // TODO: Initialize AppKit when @reown/appkit is installed
  console.log('[v0] AppKit initialization placeholder - install @reown/appkit to enable')
  return null
}

export const useAppKit = () => null
export const useAppKitAccount = () => null

