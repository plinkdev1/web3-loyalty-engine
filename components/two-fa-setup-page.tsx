'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { AlertCircle, Copy, Loader2, Shield, Download } from 'lucide-react'
import Image from 'next/image'

interface TwoFASetupPageProps {
  userId: string
  email: string
  onComplete?: () => void
}

export function TwoFASetupPage({ userId, email, onComplete }: TwoFASetupPageProps) {
  const [step, setStep] = useState<'initial' | 'qr' | 'verify' | 'backup' | 'complete'>(
    'initial',
  )
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [qrCode, setQrCode] = useState('')
  const [secret, setSecret] = useState('')
  const [backupCodes, setBackupCodes] = useState<string[]>([])
  const [verificationCode, setVerificationCode] = useState('')
  const [copied, setCopied] = useState(false)

  const handleStartSetup = async () => {
    setIsLoading(true)
    setError('')

    try {
      const response = await fetch('/api/admin/2fa/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, email }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to generate 2FA setup')
      }

      const data = await response.json()
      setSecret(data.secret)
      setQrCode(data.qrCode)
      setBackupCodes(data.backupCodes)
      setStep('qr')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup failed')
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerify = async () => {
    if (!verificationCode.trim()) {
      setError('Please enter the verification code')
      return
    }

    setIsLoading(true)
    setError('')

    try {
      const response = await fetch('/api/admin/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          token: verificationCode,
          secret,
          backupCodes,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Verification failed')
      }

      setStep('backup')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed')
    } finally {
      setIsLoading(false)
    }
  }

  const handleComplete = () => {
    setStep('complete')
    onComplete?.()
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const downloadBackupCodes = () => {
    const content = `Airpoints 2FA Backup Codes\n\nGenerated: ${new Date().toISOString()}\n\n${backupCodes.join('\n')}\n\nStore these codes in a safe place. Each code can only be used once.`
    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'airpoints-backup-codes.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100 dark:from-slate-900 dark:to-slate-800 p-4">
      <Card className="w-full max-w-md p-8">
        {step === 'initial' && (
          <div className="space-y-6">
            <div className="text-center">
              <Shield className="w-12 h-12 mx-auto mb-4 text-primary" />
              <h1 className="text-2xl font-bold">Enable Two-Factor Authentication</h1>
              <p className="text-sm text-muted-foreground mt-2">
                Add an extra layer of security to your admin account
              </p>
            </div>

            <div className="bg-blue-50 dark:bg-slate-800 p-4 rounded-lg space-y-2">
              <p className="text-sm font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                What you need
              </p>
              <ul className="text-sm text-muted-foreground space-y-1 ml-6">
                <li>An authenticator app (Google Authenticator, Authy, Microsoft Authenticator)</li>
                <li>A safe place to store backup codes</li>
              </ul>
            </div>

            <Button onClick={handleStartSetup} disabled={isLoading} className="w-full">
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Setting up...
                </>
              ) : (
                <>
                  <Shield className="w-4 h-4 mr-2" />
                  Start Setup
                </>
              )}
            </Button>
          </div>
        )}

        {step === 'qr' && (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-xl font-bold">Scan QR Code</h2>
              <p className="text-sm text-muted-foreground mt-2">
                Scan this with your authenticator app
              </p>
            </div>

            {qrCode && (
              <div className="flex justify-center">
                <div className="bg-white p-4 rounded-lg">
                  <Image src={qrCode || "/placeholder.svg"} alt="2FA QR Code" width={200} height={200} />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">Manual Entry</p>
              <div className="flex gap-2">
                <Input
                  value={secret}
                  readOnly
                  className="font-mono text-xs"
                  onClick={() => copyToClipboard(secret)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => copyToClipboard(secret)}
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Click to copy if your app doesn't support QR codes
              </p>
            </div>

            <Button onClick={() => setStep('verify')} className="w-full">
              Next
            </Button>
          </div>
        )}

        {step === 'verify' && (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-xl font-bold">Verify Setup</h2>
              <p className="text-sm text-muted-foreground mt-2">
                Enter the 6-digit code from your authenticator app
              </p>
            </div>

            <div>
              <Input
                placeholder="000000"
                value={verificationCode}
                onChange={(e) => {
                  setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  setError('')
                }}
                maxLength={6}
                className="text-center text-2xl tracking-widest"
                disabled={isLoading}
              />
            </div>

            {error && <p className="text-sm text-destructive text-center">{error}</p>}

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setStep('qr')}
                disabled={isLoading}
                className="flex-1"
              >
                Back
              </Button>
              <Button onClick={handleVerify} disabled={isLoading} className="flex-1">
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  'Verify'
                )}
              </Button>
            </div>
          </div>
        )}

        {step === 'backup' && (
          <div className="space-y-6">
            <div className="text-center">
              <Shield className="w-12 h-12 mx-auto mb-4 text-green-600" />
              <h2 className="text-xl font-bold">Save Backup Codes</h2>
              <p className="text-sm text-muted-foreground mt-2">
                Store these codes in a safe place. Use them if you lose access to your authenticator.
              </p>
            </div>

            <div className="bg-slate-100 dark:bg-slate-900 p-4 rounded-lg max-h-64 overflow-y-auto">
              <div className="font-mono text-xs space-y-2">
                {backupCodes.map((code, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded"
                  >
                    <span>{code}</span>
                    <button
                      onClick={() => copyToClipboard(code)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={downloadBackupCodes}
                className="flex-1 bg-transparent"
              >
                <Download className="w-4 h-4 mr-2" />
                Download
              </Button>
              <Button onClick={handleComplete} className="flex-1">
                Complete
              </Button>
            </div>

            <p className="text-xs text-destructive bg-destructive/10 p-2 rounded">
              Do not share these codes with anyone. Each code can only be used once.
            </p>
          </div>
        )}

        {step === 'complete' && (
          <div className="space-y-6 text-center">
            <Shield className="w-12 h-12 mx-auto text-green-600" />
            <div>
              <h2 className="text-xl font-bold">2FA Enabled!</h2>
              <p className="text-sm text-muted-foreground mt-2">
                Your account is now protected with two-factor authentication
              </p>
            </div>
            <Button onClick={onComplete} className="w-full">
              Done
            </Button>
          </div>
        )}
      </Card>
    </div>
  )
}
