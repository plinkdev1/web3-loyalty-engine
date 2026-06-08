import { supabase } from '@/lib/supabase-client'
import { ethers } from 'ethers'

export type AuthType = 'email' | 'wallet' | 'zklogin'

export interface WalletAuthMessage {
  address: string
  timestamp: number
  nonce: string
}

/**
 * Generate a message for the user to sign with their wallet
 * This proves ownership of the wallet address
 */
export function generateWalletSignMessage(address: string): WalletAuthMessage {
  const timestamp = Date.now()
  const nonce = Math.random().toString(36).substring(2, 15)

  return {
    address,
    timestamp,
    nonce,
  }
}

/**
 * Create a human-readable message for wallet signing
 */
export function createSignableMessage(message: WalletAuthMessage): string {
  return `Sign this message to authenticate with Airpoints\n\nWallet: ${message.address}\nTimestamp: ${message.timestamp}\nNonce: ${message.nonce}\n\nThis is a one-time authentication request and does not spend any gas.`
}

/**
 * Verify wallet signature (EVM-compatible chains)
 */
export function verifyWalletSignature(
  message: string,
  signature: string,
  address: string,
): boolean {
  try {
    const recoveredAddress = ethers.verifyMessage(message, signature)
    return recoveredAddress.toLowerCase() === address.toLowerCase()
  } catch (error) {
    console.error('Signature verification failed:', error)
    return false
  }
}

/**
 * Register or login a wallet user
 */
export async function authenticateWithWallet(
  walletAddress: string,
  signature: string,
  message: string,
  authType: 'wallet' | 'zklogin' = 'wallet',
) {
  try {
    // Verify the signature
    if (!verifyWalletSignature(message, signature, walletAddress)) {
      throw new Error('Invalid signature')
    }

    // Check if wallet user exists
    const { data: existingWallet, error: fetchError } = await supabase
      .from('wallet_users')
      .select('*')
      .eq('wallet_address', walletAddress)
      .single()

    if (fetchError && fetchError.code !== 'PGRST116') {
      throw new Error(`Database error: ${fetchError.message}`)
    }

    // If wallet user exists, update last_login_at
    if (existingWallet) {
      const { error: updateError } = await supabase
        .from('wallet_users')
        .update({ last_login_at: new Date().toISOString() })
        .eq('wallet_address', walletAddress)

      if (updateError) {
        throw new Error(`Failed to update wallet user: ${updateError.message}`)
      }

      // Check if they have a role assigned
      const { data: roleData, error: roleError } = await supabase
        .from('airpoints_roles')
        .select('*')
        .eq('wallet_address', walletAddress)
        .single()

      if (roleError && roleError.code !== 'PGRST116') {
        console.warn('Could not fetch role:', roleError.message)
      }

      return {
        success: true,
        walletAddress,
        isNewUser: false,
        role: roleData?.role || 'user',
        authType,
      }
    }

    // Create new wallet user
    const { error: createError } = await supabase
      .from('wallet_users')
      .insert({
        wallet_address: walletAddress,
        last_login_at: new Date().toISOString(),
        chain: 'ethereum', // Default to Ethereum, can be overridden
      })

    if (createError) {
      throw new Error(`Failed to create wallet user: ${createError.message}`)
    }

    // Create initial role for new user (default to 'user')
    const { error: roleError } = await supabase
      .from('airpoints_roles')
      .insert({
        wallet_address: walletAddress,
        role: 'user',
        auth_type: authType,
      })

    if (roleError && roleError.code !== '23505') {
      // 23505 = unique violation, role may already exist
      console.warn('Role creation warning:', roleError.message)
    }

    return {
      success: true,
      walletAddress,
      isNewUser: true,
      role: 'user',
      authType,
    }
  } catch (error) {
    console.error('Wallet authentication error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Link wallet to existing Supabase auth user (for email users)
 */
export async function linkWalletToUser(
  walletAddress: string,
  userId: string,
  signature: string,
  message: string,
) {
  try {
    // Verify signature
    if (!verifyWalletSignature(message, signature, walletAddress)) {
      throw new Error('Invalid signature')
    }

    // Update airpoints_roles to include wallet_address
    const { error: updateError } = await supabase
      .from('airpoints_roles')
      .update({ wallet_address: walletAddress })
      .eq('user_id', userId)

    if (updateError) {
      throw new Error(`Failed to link wallet: ${updateError.message}`)
    }

    // Update or create wallet_users record
    const { data: existingWallet, error: fetchError } = await supabase
      .from('wallet_users')
      .select('*')
      .eq('wallet_address', walletAddress)
      .single()

    if (fetchError && fetchError.code !== 'PGRST116') {
      throw new Error(`Database error: ${fetchError.message}`)
    }

    if (!existingWallet) {
      const { error: createError } = await supabase
        .from('wallet_users')
        .insert({
          wallet_address: walletAddress,
          last_login_at: new Date().toISOString(),
        })

      if (createError && createError.code !== '23505') {
        console.warn('Wallet user creation warning:', createError.message)
      }
    }

    return {
      success: true,
      walletAddress,
      userId,
    }
  } catch (error) {
    console.error('Wallet linking error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Format wallet address for display
 */
export function formatWalletAddress(address: string, chars = 6): string {
  if (!address) return ''
  if (address.length <= chars * 2 + 3) return address
  return `${address.slice(0, chars)}...${address.slice(-chars)}`
}

/**
 * Validate wallet address format (supports EVM, Solana, Sui)
 */
export function isValidWalletAddress(address: string): boolean {
  if (!address) return false

  // EVM addresses (Ethereum, Sui, etc): 0x + 40 hex chars
  if (/^0x[a-fA-F0-9]{40}$/.test(address)) return true

  // Sui addresses: 0x + 64 hex chars or shorter
  if (/^0x[a-fA-F0-9]{1,64}$/.test(address)) return true

  // Solana addresses: base58, 32-44 chars
  if (/^[1-9A-HJ-NP-Z]{32,44}$/.test(address)) return true

  // Bitcoin addresses: various formats (simplified)
  if (/^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address)) return true

  return false
}

/**
 * Detect chain from wallet address format
 * Returns: 'ethereum', 'sui', 'solana', 'bitcoin', or 'unknown'
 */
export function detectChainFromAddress(address: string): string {
  if (!address) return 'unknown'

  // Sui: 0x + up to 64 hex chars (often shorter in practice)
  if (/^0x[a-fA-F0-9]{1,64}$/.test(address)) {
    if (address.length === 66) return 'ethereum' // 0x + 64 hex chars
    if (address.length <= 50) return 'sui' // Short Sui addresses
    return 'ethereum' // Default EVM
  }

  // Solana: 32-44 base58 chars
  if (/^[1-9A-HJ-NP-Z]{32,44}$/.test(address)) return 'solana'

  // Bitcoin: Legacy, P2SH, Bech32
  if (/^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address)) return 'bitcoin'
  if (/^bc1[a-z0-9]{39,59}$/.test(address)) return 'bitcoin'

  return 'unknown'
}

/**
 * Get provider name based on chain
 */
export function getProviderForChain(chain: string): string {
  const providerMap: Record<string, string> = {
    ethereum: 'MetaMask / EVM Wallet',
    sui: 'Sui Wallet / DappKit',
    solana: 'Phantom / Solana Wallet',
    bitcoin: 'Bitcoin Wallet',
    unknown: 'Unknown Wallet',
  }
  return providerMap[chain] || 'Unknown Wallet'
}

/**
 * Check if wallet address is stored locally (for testing)
 */
export function getLocalStorageWallet(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem('airpoints_wallet_address')
}

/**
 * Save wallet address locally (for testing/fallback)
 */
export function saveLocalStorageWallet(address: string): void {
  if (typeof window === 'undefined') return
  localStorage.setItem('airpoints_wallet_address', address)
  localStorage.setItem('airpoints_wallet_auth_type', 'wallet')
}

/**
 * Clear local wallet data
 */
export function clearLocalStorageWallet(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem('airpoints_wallet_address')
  localStorage.removeItem('airpoints_wallet_auth_type')
}
