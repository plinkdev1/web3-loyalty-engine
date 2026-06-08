# Convert to $ATLAS - User Guide, Partner Integration & FAQ

## Tab 1: User Guide

### How to Convert Airpoints to $ATLAS

#### Step 1: Navigate to Convert Tab
1. Go to Airpoints Master Dashboard
2. Click the **Convert** tab (between Tiers and Premium)

#### Step 2: Select Token & Amount
- **Token Selector**: Currently $ATLAS (default)
- **Input Amount**: Enter Airpoints to convert
- **Quick Select Buttons**: 10%, 25%, 50%, 100% of balance

#### Step 3: Preview Conversion
The preview section shows:
- **Airpoints Input**: Amount you're converting
- **Conversion Fee**: Charged based on your tier
- **$ATLAS Output**: Tokens you'll receive
- **Exchange Rate**: Current 1 AP = X $ATLAS
- **Estimated Time**: Usually <30 seconds

**Fee Breakdown by Tier**:
- Bronze: 3% fee
- Silver: 2% fee
- Gold: 1% fee
- Platinum: 0% fee (Free!)

#### Step 4: Confirm & Convert
1. Click **Convert Now** button
2. Review confirmation modal
3. Click **Confirm** to proceed
4. Wait for blockchain confirmation

#### Step 5: View Transaction Status
- Status shown as: **Pending** → **Completed**
- View transaction digest (blockchain hash)
- Check your $ATLAS balance in "My Tokens"

### Understanding Your Conversion

**Example Conversion** (Tier: Silver, 1000 AP):
```
Airpoints Input:        1000 AP
Tier-Based Fee (2%):   -20 AP
Total Spent:            1020 AP
Actual Conversion:      1000 AP
$ATLAS Received:        500 $ATLAS (at 1 AP = 0.5 $ATLAS rate)
```

### Minimum & Maximum Limits
- **Minimum**: 100 Airpoints per conversion
- **Maximum**: 50,000 Airpoints per conversion
- **Daily Limit**: 100,000 Airpoints total

### Viewing Your $ATLAS Tokens
1. Go to **My Hub** tab
2. Click **My Tokens** section
3. View your $ATLAS balance and recent conversions
4. Click transaction link to view on blockchain explorer

### Important Notes
- Conversions are **irreversible** once confirmed
- Fees are deducted from your Airpoints balance
- Transaction confirmation takes 15-60 seconds
- You can only convert once every 5 minutes

---

## Tab 2: Partner Integration

### How to Add Your Token to Airpoints

If you represent a token/project and want to integrate with Airpoints' conversion system, follow this guide.

### Prerequisites
1. **Token Ready**: Your token deployed on supported blockchain (Sui, Ethereum, etc)
2. **Contract Address**: Public token contract address
3. **Initial Rate**: Proposed conversion rate (1 Airpoint = X tokens)
4. **Support Team**: Someone to manage your token configuration

### Integration Steps

#### Step 1: Submit Token Request
1. Send request to: `partnerships@airpoints.io`
2. Include:
   - Token name & symbol
   - Network (Sui, Ethereum, Solana, etc)
   - Contract address
   - Initial conversion rate
   - Project description
   - Business model/revenue sharing (if applicable)

#### Step 2: Verification & Approval
Airpoints team reviews:
- Token legitimacy & security
- Contract audit (if available)
- Initial rate reasonableness
- Compliance requirements
- Revenue split terms (if any)

#### Step 3: Token Activation
Once approved:
- Token added to `tokens_config` table
- Conversion rate configured
- UI dropdown updated
- Testing phase begins

#### Step 4: API Access
You receive API credentials for:
```
POST /api/partner/conversions/stats
- View real-time conversion metrics for your token

GET /api/partner/rates
- Check current conversion rate

PUT /api/partner/rate-update
- Submit rate update (requires verification)
```

### Token Conversion API (For Your Backend)

#### Endpoint: Get Conversion Preview
```bash
POST /api/convert/preview
Authorization: Bearer {partner_token}
Content-Type: application/json

{
  "airpoints_amount": 1000,
  "token_id": "atlas-123"
}

Response:
{
  "token_amount": 500,
  "fee": 20,
  "final_airpoints_cost": 1020,
  "exchange_rate": 0.5,
  "min_amount": 100,
  "max_amount": 50000,
  "completion_time_seconds": 30
}
```

#### Endpoint: Execute Conversion (Webhook)
```bash
POST /api/convert/execute
Authorization: Bearer {partner_token}
Content-Type: application/json

{
  "airpoints_amount": 1000,
  "token_id": "atlas-123",
  "user_wallet": "0x1234567890abcdef"
}

Response:
{
  "conversion_id": "conv-xyz-789",
  "status": "pending",
  "tx_digest": "0x...",
  "token_amount": 500,
  "estimated_completion": "2024-02-15T10:30:00Z"
}
```

#### Webhook: Conversion Status Update
```
Your backend receives POST:
POST {your_webhook_url}
{
  "conversion_id": "conv-xyz-789",
  "status": "completed",
  "tx_digest": "0x...",
  "timestamp": "2024-02-15T10:30:15Z"
}
```

### Fee Sharing Model

**Default Structure**:
- Airpoints platform fee: 70%
- Partner (your project): 30%

**Example** (1000 AP conversion with 2% platform fee):
```
Total Platform Fee: 20 AP
├─ Airpoints: 14 AP (70%)
└─ Your Project: 6 AP (30%)
```

### Monitoring Your Conversions

#### Dashboard Access
- URL: `airpoints.io/admin/partner-stats?token=atlas`
- View:
  - Daily conversions count
  - Total volume
  - Fees earned
  - Top converting users

#### API Endpoint: Get Stats
```bash
GET /api/partner/stats?token_id=atlas-123
Authorization: Bearer {partner_token}

Response:
{
  "total_conversions": 1500,
  "total_airpoints_converted": 750000,
  "fees_earned": 4500,
  "today_conversions": 150,
  "today_volume": 75000,
  "conversion_rate": 0.5,
  "daily_trends": [
    {"date": "2024-02-14", "conversions": 120, "volume": 60000},
    {"date": "2024-02-15", "conversions": 150, "volume": 75000}
  ]
}
```

### Rate Update Process

**If you need to change your token's conversion rate**:

1. Submit rate change request with reasoning
2. Airpoints reviews & approves (within 24 hours)
3. Rate updated in system
4. Users are notified of new rate
5. Change takes effect next conversion

---

## Tab 3: FAQ

### General Questions

**Q: What is $ATLAS and why convert to it?**
A: $ATLAS is the Atlas Protocol token. Converting Airpoints to $ATLAS lets you earn crypto rewards while staying in the Airpoints ecosystem. It's the first partner token supported by Airpoints.

**Q: Is my conversion reversible?**
A: No, once confirmed, conversions are permanent. You cannot convert $ATLAS back to Airpoints. Please review your conversion carefully before confirming.

**Q: How long does a conversion take?**
A: Typically 15-60 seconds from submission to completion. You'll see status updates in real-time.

**Q: What if my conversion fails?**
A: If a conversion fails, your Airpoints are refunded automatically. You'll see the error reason in your conversion history. You can retry immediately.

**Q: Can I cancel a pending conversion?**
A: Only if the transaction hasn't been signed yet. Once submitted to blockchain, it cannot be cancelled.

### Fee Questions

**Q: Why am I paying a conversion fee?**
A: Fees cover:
- Blockchain transaction costs (gas)
- Platform infrastructure
- Payment processing
- Token distribution

**Q: How can I reduce my conversion fees?**
A: Upgrade your tier! Higher tiers have lower fees:
- Bronze: 3%
- Silver: 2%
- Gold: 1%
- Platinum: 0% (Free!)

**Q: Is there a way to get fee waivers?**
A: Yes! Premium tier users (Platinum) get 0% conversion fees as a perk.

### Technical Questions

**Q: Which blockchain is $ATLAS on?**
A: Currently $ATLAS is on Sui testnet (development). Future versions may support Sui mainnet.

**Q: What's the contract address for $ATLAS?**
A: For Sui testnet: `0xsuiatlas...` (available in "My Tokens" section)

**Q: Can I transfer my $ATLAS to other wallets?**
A: Yes, your $ATLAS is standard SPL/token. You can transfer it using any Sui-compatible wallet.

**Q: What if I made a mistake in my wallet address?**
A: You cannot change it after confirming. Contact support immediately if you sent tokens to a wrong address.

### Account & Security

**Q: Is my conversion data secure?**
A: Yes, all conversions are encrypted and stored securely. We never store wallet private keys.

**Q: Can I have multiple $ATLAS wallets?**
A: You can convert to different wallet addresses. Just ensure you have permission/access to those addresses.

**Q: How is my tier determined for fees?**
A: Your tier is set based on your total Airpoints balance. Tiers update automatically as your balance grows.

**Q: What if I dispute a conversion?**
A: Contact support@airpoints.io with your conversion ID. Our team can review blockchain records and assist.

### Integration Questions (For Partners)

**Q: How do I integrate my token with Airpoints?**
A: See **Partner Integration** tab above. Submit a request to partnerships@airpoints.io with your token details.

**Q: What commission does Airpoints take?**
A: Airpoints takes 70% of platform fees (2-3% of converted amount), partners keep 30%.

**Q: Can I set my own conversion rate?**
A: You propose an initial rate during onboarding. Rate changes require Airpoints approval to prevent market manipulation.

**Q: What data do I get access to?**
A: Partner dashboard shows:
- Total conversions for your token
- Daily/weekly volumes
- User conversion patterns
- Fees earned

**Q: How often can I request rate updates?**
A: Once per month. Rate changes take 24 hours to process.

### Troubleshooting

**Q: I don't see the Convert tab - why?**
A: - Check if you're logged in
- Ensure you have at least 100 Airpoints
- Try refreshing the page
- Check browser console for errors

**Q: My conversion is stuck on "Pending" - what do I do?**
A: - Wait up to 60 seconds
- Check your internet connection
- Refresh the page
- Contact support if stuck >5 minutes

**Q: I converted but don't see the $ATLAS in my wallet - where is it?**
A: - Allow 1-2 minutes for blockchain confirmation
- Check "My Tokens" for status
- Verify you have the right wallet address in settings
- Contact support with your conversion ID

**Q: The conversion rate changed mid-conversion - why?**
A: Rates can fluctuate based on market conditions and partner updates. The rate is locked when you click "Preview" and valid for 5 minutes.

**Q: Can I convert more than my balance?**
A: No, the system won't allow conversions exceeding your Airpoints balance. Also enforces daily/hourly limits.

---

## Contact & Support

- **User Support**: support@airpoints.io
- **Partner Support**: partnerships@airpoints.io
- **Technical Issues**: dev-support@airpoints.io
- **Discord**: https://discord.gg/airpoints (community)

---

**Last Updated**: February 2024
**Version**: 1.0
**Status**: Pre-Launch (Testing Phase)
