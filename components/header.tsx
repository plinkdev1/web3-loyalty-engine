'use client'

import { Moon, Sun, LogOut, Wallet, Copy, Check } from 'lucide-react'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'
import Image from 'next/image'
import { useAuth } from '@/context/auth-context'
import { useState } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function Header() {
  const { theme, setTheme } = useTheme()
  const { user, walletAddress, userRole, logout, authType } = useAuth()
  const [copied, setCopied] = useState(false)

  const displayAddress = user?.email || walletAddress
  const displayAddressShort = displayAddress
    ? displayAddress.length > 20
      ? `${displayAddress.slice(0, 6)}...${displayAddress.slice(-4)}`
      : displayAddress
    : null

  const handleCopyAddress = () => {
    if (displayAddress) {
      navigator.clipboard.writeText(displayAddress)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleLogout = async () => {
    await logout()
  }

  return (
    <header className="border-b border-border bg-background sticky top-0 z-50">
      <div className="container mx-auto px-4 py-3 flex items-center justify-between">
        {/* Logo and Branding - Left */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="relative w-12 h-12 rounded-2xl overflow-hidden shadow-md">
            <Image
              src="/images/airpoints-logo.png"
              alt="Airpoints Logo"
              width={48}
              height={48}
              className="w-full h-full object-cover"
              priority
              quality={100}
            />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">
              Airpoints
            </h1>
            <p className="text-xs text-muted-foreground font-medium">Master Dashboard</p>
          </div>
        </div>

        {/* Wallet/User Info and Actions - Right */}
        <div className="flex items-center gap-2 ml-auto">
          {/* Auth Status Badge */}
          {displayAddress && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-muted/50 rounded-lg border border-border/50">
              <div className="flex items-center gap-1">
                {authType === 'email' ? (
                  <div className="w-2 h-2 rounded-full bg-blue-500" />
                ) : authType === 'wallet' ? (
                  <Wallet className="w-3 h-3 text-amber-500" />
                ) : authType === 'zklogin' ? (
                  <div className="w-2 h-2 rounded-full bg-purple-500" />
                ) : null}
                <span className="text-xs font-medium text-foreground">{userRole?.role || 'user'}</span>
              </div>
            </div>
          )}

          {/* User/Wallet Dropdown */}
          {displayAddress && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-lg gap-2 hidden sm:flex"
                  title={`${authType === 'email' ? 'Email' : authType === 'wallet' ? 'Wallet' : 'ZK Login'}: ${displayAddress}`}
                >
                  {authType === 'wallet' || authType === 'zklogin' ? (
                    <Wallet className="w-4 h-4" />
                  ) : (
                    <div className="w-4 h-4 rounded-full bg-blue-500/20 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-blue-500" />
                    </div>
                  )}
                  <span className="text-sm truncate max-w-[150px]">{displayAddressShort}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {/* Full Address */}
                <div className="px-2 py-1.5">
                  <p className="text-xs text-muted-foreground mb-1">
                    {authType === 'email' ? 'Email' : authType === 'wallet' ? 'Wallet Address' : 'ZK Login (Ephemeral)'}
                  </p>
                  <div className="flex items-center gap-2 bg-muted/50 rounded p-2 font-mono text-xs break-all">
                    <span className="flex-1">{displayAddress}</span>
                    <button
                      onClick={handleCopyAddress}
                      className="flex-shrink-0 hover:bg-muted rounded p-1 transition-colors"
                      title="Copy"
                    >
                      {copied ? (
                        <Check className="w-4 h-4 text-green-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Auth Type Info */}
                <div className="px-2 py-1.5 border-t border-border/30 text-xs">
                  {authType === 'email' && (
                    <p className="text-muted-foreground">
                      <strong>Email Auth</strong> - Requires 2FA for admin access
                    </p>
                  )}
                  {authType === 'wallet' && (
                    <p className="text-muted-foreground">
                      <strong>Wallet Auth</strong> - Signature-verified authentication
                    </p>
                  )}
                  {authType === 'zklogin' && (
                    <p className="text-muted-foreground">
                      <strong>ZK Login</strong> - Ephemeral wallet, no gas needed
                    </p>
                  )}
                </div>

                <DropdownMenuSeparator />

                {/* Logout */}
                <DropdownMenuItem onClick={handleLogout} className="text-destructive">
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* Theme Toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="rounded-lg"
          >
            {theme === 'dark' ? (
              <Sun className="w-5 h-5" />
            ) : (
              <Moon className="w-5 h-5" />
            )}
          </Button>

          {/* Mobile Menu Logout (if no dropdown due to space) */}
          {displayAddress && (
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              className="sm:hidden rounded-lg"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5 text-destructive" />
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}

