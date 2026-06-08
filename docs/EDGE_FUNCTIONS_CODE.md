# Supabase Edge Functions - Deno Code

## Setup Instructions

1. In Supabase, go to **Edge Functions** (left sidebar)
2. For each function below, click **Create Function**
3. Copy the code from the corresponding section
4. Save and deploy

Each function is a separate Edge Function to be deployed individually.

---

## Edge Function 1: `get-airpoints-balance`

**Type:** POST  
**Purpose:** Retrieve user balance and tier information

```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

interface GetBalanceRequest {
  wallet_address: string
}

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    const { wallet_address } = (await req.json()) as GetBalanceRequest

    // Validate wallet address
    if (!wallet_address || !/^0x[a-fA-F0-9]{40}$/.test(wallet_address)) {
      return new Response(
        JSON.stringify({ error: "Invalid wallet address" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Query user balance and tier
    const { data, error } = await supabase
      .from("airpoints_users")
      .select("wallet_address, current_balance, current_tier, lifetime_earned")
      .eq("wallet_address", wallet_address)
      .single()

    if (error || !data) {
      return new Response(
        JSON.stringify({ error: "User not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  } catch (err) {
    console.error("Error:", err)
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
```

---

## Edge Function 2: `get-airpoints-history`

**Type:** POST  
**Purpose:** Retrieve user transaction history (last 50 entries)

```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

interface GetHistoryRequest {
  wallet_address: string
  limit?: number
}

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    const { wallet_address, limit = 50 } = (await req.json()) as GetHistoryRequest

    // Validate wallet address
    if (!wallet_address || !/^0x[a-fA-F0-9]{40}$/.test(wallet_address)) {
      return new Response(
        JSON.stringify({ error: "Invalid wallet address" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Query transactions
    const { data, error, count } = await supabase
      .from("airpoints_transactions")
      .select("*", { count: "exact" })
      .eq("wallet_address", wallet_address)
      .order("created_at", { ascending: false })
      .limit(limit)

    if (error) {
      throw error
    }

    return new Response(
      JSON.stringify({
        wallet_address,
        total_count: count,
        transactions: data || [],
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    )
  } catch (err) {
    console.error("Error:", err)
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
```

---

## Edge Function 3: `earn-airpoints`

**Type:** POST  
**Purpose:** Add points to user account and record transaction

```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

interface EarnRequest {
  wallet_address: string
  amount: number
  action_type: string
  reason?: string
  source_app?: string
}

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    const { wallet_address, amount, action_type, reason, source_app } =
      (await req.json()) as EarnRequest

    // Validate inputs
    if (!wallet_address || !/^0x[a-fA-F0-9]{40}$/.test(wallet_address)) {
      return new Response(
        JSON.stringify({ error: "Invalid wallet address" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    if (!amount || amount <= 0) {
      return new Response(
        JSON.stringify({ error: "Invalid amount" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Call the insert_transaction function
    const { data, error } = await supabase.rpc("insert_transaction", {
      p_wallet_address: wallet_address,
      p_action_type: action_type || "earn",
      p_amount: amount,
      p_reason: reason || "Earn points",
      p_source_app: source_app || "master",
    })

    if (error) {
      throw error
    }

    // Fetch updated user data
    const { data: userData, error: userError } = await supabase
      .from("airpoints_users")
      .select("current_balance, current_tier, lifetime_earned")
      .eq("wallet_address", wallet_address)
      .single()

    if (userError) {
      throw userError
    }

    return new Response(
      JSON.stringify({
        success: true,
        transaction_id: data?.[0]?.transaction_id,
        wallet_address,
        amount,
        new_balance: userData?.current_balance,
        tier: userData?.current_tier,
        lifetime_earned: userData?.lifetime_earned,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    )
  } catch (err) {
    console.error("Error:", err)
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
```

---

## Edge Function 4: `redeem-airpoints`

**Type:** POST  
**Purpose:** Deduct points from user account and record transaction

```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

interface RedeemRequest {
  wallet_address: string
  amount: number
  reason?: string
}

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    const { wallet_address, amount, reason } = (await req.json()) as RedeemRequest

    // Validate inputs
    if (!wallet_address || !/^0x[a-fA-F0-9]{40}$/.test(wallet_address)) {
      return new Response(
        JSON.stringify({ error: "Invalid wallet address" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    if (!amount || amount <= 0) {
      return new Response(
        JSON.stringify({ error: "Invalid amount" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Check balance first
    const { data: userData, error: checkError } = await supabase
      .from("airpoints_users")
      .select("current_balance")
      .eq("wallet_address", wallet_address)
      .single()

    if (checkError || !userData) {
      return new Response(
        JSON.stringify({ error: "User not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    if (userData.current_balance < amount) {
      return new Response(
        JSON.stringify({ error: "Insufficient balance", current_balance: userData.current_balance }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Call the insert_transaction function for redeem
    const { data, error } = await supabase.rpc("insert_transaction", {
      p_wallet_address: wallet_address,
      p_action_type: "redeem",
      p_amount: amount,
      p_reason: reason || "Redeem points",
      p_source_app: "master",
    })

    if (error) {
      throw error
    }

    // Fetch updated user data
    const { data: updatedUser, error: userError } = await supabase
      .from("airpoints_users")
      .select("current_balance, current_tier")
      .eq("wallet_address", wallet_address)
      .single()

    if (userError) {
      throw userError
    }

    return new Response(
      JSON.stringify({
        success: true,
        transaction_id: data?.[0]?.transaction_id,
        wallet_address,
        amount_redeemed: amount,
        new_balance: updatedUser?.current_balance,
        tier: updatedUser?.current_tier,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    )
  } catch (err) {
    console.error("Error:", err)
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
```

---

## Edge Function 5: `get-slave-stats`

**Type:** POST  
**Purpose:** Get per-app (slave) balances for a wallet

```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

interface GetSlaveStatsRequest {
  wallet_address: string
}

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    const { wallet_address } = (await req.json()) as GetSlaveStatsRequest

    // Validate wallet address
    if (!wallet_address || !/^0x[a-fA-F0-9]{40}$/.test(wallet_address)) {
      return new Response(
        JSON.stringify({ error: "Invalid wallet address" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Query slave balances
    const { data, error } = await supabase
      .from("slave_balances")
      .select("slave_app, balance, tier, last_earned_date")
      .eq("wallet_address", wallet_address)
      .order("slave_app")

    if (error) {
      throw error
    }

    return new Response(
      JSON.stringify({
        wallet_address,
        slave_apps: data || [],
        total_count: data?.length || 0,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    )
  } catch (err) {
    console.error("Error:", err)
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
```

---

## Edge Function 6: `get-dashboard-summary`

**Type:** GET  
**Purpose:** Get global dashboard stats (total users, total points, etc.)

```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    // Get total users
    const { count: totalUsers } = await supabase
      .from("airpoints_users")
      .select("*", { count: "exact", head: true })

    // Get tier distribution
    const { data: tierData } = await supabase
      .from("airpoints_users")
      .select("current_tier")

    const tierCounts = {
      Bronze: 0,
      Silver: 0,
      Gold: 0,
      Platinum: 0,
    }

    tierData?.forEach((user: any) => {
      tierCounts[user.current_tier as keyof typeof tierCounts]++
    })

    // Get total points in system
    const { data: usersData } = await supabase
      .from("airpoints_users")
      .select("current_balance, lifetime_earned")

    let totalBalance = 0
    let totalLifetime = 0

    usersData?.forEach((user: any) => {
      totalBalance += user.current_balance || 0
      totalLifetime += user.lifetime_earned || 0
    })

    // Get recent transactions (last 24 hours)
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const { data: recentTx, count: recentCount } = await supabase
      .from("airpoints_transactions")
      .select("*", { count: "exact" })
      .gte("created_at", yesterday)

    return new Response(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        users: {
          total: totalUsers,
          by_tier: tierCounts,
        },
        points: {
          total_in_circulation: totalBalance,
          total_lifetime_earned: totalLifetime,
        },
        transactions: {
          last_24h: recentCount,
          total_volume: totalLifetime,
        },
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    )
  } catch (err) {
    console.error("Error:", err)
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
```

---

## Deployment Notes

1. Each function should be deployed individually in Supabase
2. All functions automatically get a unique URL after deployment
3. Functions are available at: `https://<your-project>.supabase.co/functions/v1/<function-name>`
4. SERVICE_ROLE_KEY is automatically available in Deno.env
