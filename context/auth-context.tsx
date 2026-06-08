'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase-client'
import type { User } from '@supabase/supabase-js'

export type UserRole = 'admin' | 'partner' | 'user'
export type AuthType = 'email' | 'wallet' | 'zklogin'

export interface UserRoleData {
  id?: string
  user_id?: string
  wallet_address?: string
  role: UserRole
  partner_id?: string
  auth_type: AuthType
}

export interface AuthContextType {
  user: User | null
  walletAddress: string | null
  userRole: UserRoleData | null
  authType: AuthType | null
  isLoading: boolean
  isAuthenticated: boolean
  logout: () => Promise<void>
  loginWithWallet: (walletAddress: string, signature: string, message: string) => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [walletAddress, setWalletAddress] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<UserRoleData | null>(null)
  const [authType, setAuthType] = useState<AuthType | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubscribed, setIsSubscribed] = useState(false)

  // Fetch role from server-only admin check + database
  const fetchUserRole = async (
    identifier: string,
    type: AuthType,
    userEmail?: string,
  ): Promise<UserRoleData | null> => {
    try {
      // For email auth: check with server first (privileged emails list is server-only)
      if (type === 'email' && userEmail && identifier) {
        console.log('[v0] Checking admin status on server for:', userEmail)
        try {
          const response = await fetch('/api/auth/check-admin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: identifier,
              email: userEmail,
            }),
          })

          const { role, auth_type } = await response.json()

          // If admin check succeeded, return admin role
          if (role === 'admin') {
            console.log('[v0] Server returned admin role for:', userEmail)
            return {
              user_id: identifier,
              role: 'admin',
              auth_type: 'email',
            }
          }
        } catch (err) {
          console.error('[v0] Error calling admin check endpoint:', err)
        }
      }

      // Fallback: fetch from database for wallet/zklogin or if admin check fails
      let query = supabase
        .from('airpoints_roles')
        .select('*')

      if (type === 'email' && identifier) {
        query = query.eq('user_id', identifier)
      } else if ((type === 'wallet' || type === 'zklogin') && identifier) {
        query = query.eq('wallet_address', identifier)
      }

      const { data, error } = await query.single()

      if (error && error.code !== 'PGRST116') {
        console.error('[v0] Error fetching user role from database:', error)
        return null
      }

      console.log('[v0] User role fetched from database:', data)
      return data as UserRoleData | null
    } catch (err) {
      console.error('[v0] Error in fetchUserRole:', err)
      return null
    }
  }

  // Initialize auth state on mount
  useEffect(() => {
    let mounted = true

    const initAuth = async () => {
      try {
        // Get current session
        const {
          data: { session },
        } = await supabase.auth.getSession()

        console.log('[v0] Session check result:', session?.user?.email)

        if (mounted) {
          if (session?.user) {
            setUser(session.user)
            setAuthType('email')

            // Fetch role for authenticated user (checks server first)
            const role = await fetchUserRole(session.user.id, 'email', session.user.email)
            console.log('[v0] Role after fetch:', role)
            setUserRole(role)
          } else {
            // Check for wallet address in localStorage (for wallet auth)
            const storedWallet = localStorage.getItem('airpoints_wallet_address')
            if (storedWallet) {
              setWalletAddress(storedWallet)
              setAuthType('wallet')

              // Fetch role for wallet user
              const role = await fetchUserRole(storedWallet, 'wallet')
              setUserRole(role)
            }
          }
        }
      } catch (err) {
        console.error('[v0] Error initializing auth:', err)
      }

      // Subscribe to auth changes
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(async (event, session) => {
        console.log('[v0] Auth state changed:', event, session?.user?.email)
        if (mounted) {
          if (session?.user) {
            setUser(session.user)
            setAuthType('email')
            setWalletAddress(null)
            localStorage.removeItem('airpoints_wallet_address')

            // Fetch role when user changes (checks server first)
            const role = await fetchUserRole(session.user.id, 'email', session.user.email)
            setUserRole(role)
          } else {
            setUser(null)
            const storedWallet = localStorage.getItem('airpoints_wallet_address')
            if (storedWallet) {
              setWalletAddress(storedWallet)
              setAuthType('wallet')
              const role = await fetchUserRole(storedWallet, 'wallet')
              setUserRole(role)
            } else {
              setWalletAddress(null)
              setAuthType(null)
              setUserRole(null)
            }
          }

          setIsSubscribed(true)
          setIsLoading(false)
        }
      })

      return () => {
        mounted = false
        subscription?.unsubscribe()
      }
    }

    initAuth()
  }, [])

  const logout = async () => {
    try {
      await supabase.auth.signOut()
      setUser(null)
      setWalletAddress(null)
      setUserRole(null)
      setAuthType(null)
      localStorage.removeItem('airpoints_wallet_address')
    } catch (err) {
      console.error('[v0] Error logging out:', err)
    }
  }

  const loginWithWallet = async (wallet: string, signature: string, message: string) => {
    try {
      // Store wallet address for wallet-based auth
      localStorage.setItem('airpoints_wallet_address', wallet)
      setWalletAddress(wallet)
      setAuthType('wallet')
      setUser(null)

      // Fetch role for wallet user from database
      const role = await fetchUserRole(wallet, 'wallet')
      setUserRole(role)
    } catch (err) {
      console.error('[v0] Error logging in with wallet:', err)
      throw err
    }
  }

  const isAuthenticated = !!user || !!walletAddress

  return (
    <AuthContext.Provider
      value={{
        user,
        walletAddress,
        userRole,
        authType,
        isLoading: isLoading && !isSubscribed,
        isAuthenticated,
        logout,
        loginWithWallet,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// Hook to use auth context
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

// Hook to check if user is admin
export function useIsAdmin() {
  const { userRole } = useAuth()
  return userRole?.role === 'admin'
}

// Hook to check if user is partner
export function useIsPartner() {
  const { userRole } = useAuth()
  return userRole?.role === 'partner'
}

// Hook to check if user is regular user
export function useIsUser() {
  const { userRole } = useAuth()
  return userRole?.role === 'user'
}

// Hook to check if auth is email-based (admin/partner can use both)
export function useIsEmailAuth() {
  const { authType } = useAuth()
  return authType === 'email'
}

// Hook to check if auth is wallet-based
export function useIsWalletAuth() {
  const { authType } = useAuth()
  return authType === 'wallet' || authType === 'zklogin'
}

// Hook to check access based on role
export function useCanAccess(requiredRole: UserRole | UserRole[]) {
  const { userRole } = useAuth()
  if (!userRole) return false

  if (Array.isArray(requiredRole)) {
    return requiredRole.includes(userRole.role)
  }

  return userRole.role === requiredRole
}

// Hook to enforce auth type restrictions
export function useRequireAuthType(allowedTypes: AuthType[]) {
  const { authType } = useAuth()
  if (!authType) return false
  return allowedTypes.includes(authType)
}

// Hook to enforce role + auth type restriction
export function useRequireRoleAndAuthType(role: UserRole, authTypes: AuthType[]) {
  const { userRole, authType } = useAuth()
  if (!userRole || !authType) return false

  const roleMatches = userRole.role === role
  const authTypeMatches = authTypes.includes(authType)

  return roleMatches && authTypeMatches
}
