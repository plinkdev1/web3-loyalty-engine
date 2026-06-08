export const SUI_NETWORK = (process.env.NEXT_PUBLIC_SUI_NETWORK || 'testnet') as 'mainnet' | 'testnet' | 'devnet'
export const WALLET_CONNECT_PROJECT_ID = process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID || 'airpoints-sui-wallet'

export const SUI_RPC_URLS = {
  mainnet: 'https://fullnode.mainnet.sui.io',
  testnet: 'https://fullnode.testnet.sui.io',
  devnet: 'https://fullnode.devnet.sui.io',
} as const

export const SUPPORTED_WALLETS = [
  'Sui Wallet',
  'Suiet',
  'Ethos',
  'OKX Wallet',
] as const

export const ZKLOGIN_PROVIDERS = [
  'google',
  'facebook',
  'twitch',
] as const

export interface SuiAuthConfig {
  network: 'mainnet' | 'testnet' | 'devnet'
  walletConnectProjectId: string
  rpcUrl: string
}

export const getSuiAuthConfig = (): SuiAuthConfig => ({
  network: SUI_NETWORK,
  walletConnectProjectId: WALLET_CONNECT_PROJECT_ID,
  rpcUrl: SUI_RPC_URLS[SUI_NETWORK],
})
