'use client'

import React from 'react'
import { useEffect, useState } from 'react'
import { useAuth } from '@/context/auth-context'
import { LoginPage } from '@/components/login-page'
import { Button } from '@/components/ui/button'
import { LogOut, Loader2 } from 'lucide-react'

export function AdminGate({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, logout, user } = useAuth()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100 dark:from-slate-900 dark:to-slate-800">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <LoginPage />
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="flex justify-between items-center p-4 border-b border-border">
        <p className="text-sm text-muted-foreground">{user?.email}</p>
        <Button
          variant="ghost"
          size="sm"
          onClick={logout}
          className="text-xs"
        >
          <LogOut className="w-4 h-4 mr-2" />
          Logout
        </Button>
      </div>
      {children}
    </div>
  )
}



