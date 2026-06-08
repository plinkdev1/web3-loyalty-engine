'use client'

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useRLSVerification } from '@/hooks/use-rls-verification'
import { useIsAdmin } from '@/context/auth-context'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'

export function RLSVerificationPanel() {
  const isAdmin = useIsAdmin()
  const { results, isVerifying, verifyRLS } = useRLSVerification()
  const [showDetails, setShowDetails] = useState(false)

  if (!isAdmin) {
    return null
  }

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">RLS Policy Status</h3>
        <Button
          size="sm"
          onClick={verifyRLS}
          disabled={isVerifying}
        >
          {isVerifying && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {isVerifying ? 'Verifying...' : 'Verify RLS'}
        </Button>
      </div>

      {results.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Click "Verify RLS" to check Row-Level Security policies on database tables.
        </p>
      ) : (
        <div className="space-y-4">
          {results.map((result) => (
            <div key={result.table} className="border rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="font-medium text-sm">{result.table}</div>
                <div className="flex gap-2">
                  <Badge variant={result.canRead ? 'default' : 'destructive'} className="text-xs">
                    {result.canRead ? 'Read ✓' : 'Read ✗'}
                  </Badge>
                  {result.table === 'airpoints_transactions' && (
                    <Badge variant={result.canWrite ? 'secondary' : 'outline'} className="text-xs">
                      {result.canWrite ? 'Write ✓' : 'Write Protected'}
                    </Badge>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{result.message}</p>
            </div>
          ))}

          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              RLS policies enforce row-level access control at the database level. Users can only access rows matching their permissions.
            </AlertDescription>
          </Alert>

          <div className="pt-2">
            <button
              onClick={() => setShowDetails(!showDetails)}
              className="text-xs text-primary hover:underline"
            >
              {showDetails ? 'Hide' : 'Show'} Policy Details
            </button>

            {showDetails && (
              <div className="mt-3 bg-slate-50 dark:bg-slate-900 rounded-lg p-3 text-xs font-mono space-y-2">
                <p className="text-muted-foreground">Example RLS Policy (airpoints_balances):</p>
                <pre className="overflow-auto text-xs bg-background p-2 rounded border">
                  {`(auth.uid() = user_id) 
OR 
(SELECT role FROM airpoints_roles 
 WHERE user_id = auth.uid()) = 'admin'`}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  )
}
