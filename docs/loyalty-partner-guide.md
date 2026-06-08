# Loyalty API - Partner Integration Guide

**For:** External partners integrating with Airpoints  
**Last Updated:** February 2026

---

## Quick Start (5 Minutes)

### Step 1: Get API Credentials

Contact the Airpoints admin team to receive:
- **Partner Key**: `pk_live_abc123...` (for API authentication)
- **API Secret**: `sk_live_xyz789...` (keep this secure!)

### Step 2: Test the API

```bash
curl -X POST https://airpoints.com/api/loyalty/earn \
  -H "Authorization: Bearer pk_live_abc123..." \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "user-uuid-here",
    "points": 100,
    "action_type": "quest_complete",
    "external_reference": "quest-12345"
  }'
```

### Step 3: Integrate into Your App

See **Code Examples** section below.

---

## API Reference

### Base URL
```
Production: https://airpoints.com/api/loyalty
Staging: https://staging.airpoints.com/api/loyalty
```

### Authentication

All requests require a Bearer token in the Authorization header:
```
Authorization: Bearer YOUR_PARTNER_KEY
```

---

## Award Points (Primary Use Case)

### Endpoint: POST `/earn`

Award Airpoints to a user for completing an action in your app.

**Request:**
```json
{
  "user_id": "550e8400-e29b-41d4-a716-446655440000",
  "points": 100,
  "action_type": "quest_complete",
  "external_reference": "quest-12345",
  "metadata": {
    "quest_id": "daily-login",
    "quest_name": "Daily Login Streak",
    "difficulty": "easy"
  }
}
```

**Response (200):**
```json
{
  "success": true,
  "transaction_id": "tx-uuid",
  "new_balance": 1500,
  "points_awarded": 100,
  "timestamp": "2026-02-17T12:00:00Z"
}
```

**Error Responses:**
- `401 Unauthorized`: Invalid API key
- `429 Too Many Requests`: Rate limit exceeded (60/min default)
- `400 Bad Request`: Invalid user_id or points amount
- `404 Not Found`: User doesn't exist in Airpoints system

---

## Check User Balance

### Endpoint: GET `/balance?user_id={uuid}`

**Response:**
```json
{
  "user_id": "uuid",
  "balance": 1500,
  "tier": "Gold",
  "multiplier": 1.5
}
```

---

## Deduct Points (Optional)

### Endpoint: POST `/spend`

Allow users to spend Airpoints within your app.

**Request:**
```json
{
  "user_id": "uuid",
  "points": 50,
  "action_type": "in_app_purchase",
  "external_reference": "order-67890",
  "metadata": {
    "product_id": "boost-token",
    "product_name": "2x XP Boost"
  }
}
```

---

## Transaction History

### Endpoint: GET `/history?user_id={uuid}&limit=50&offset=0&type=earn`

**Response:**
```json
{
  "transactions": [
    {
      "id": "tx-uuid",
      "type": "earn",
      "points": 100,
      "action_type": "quest_complete",
      "partner_name": "YourPartner",
      "timestamp": "2026-02-17T12:00:00Z",
      "external_reference": "quest-12345"
    }
  ],
  "total_count": 250,
  "limit": 50,
  "offset": 0
}
```

---

## Code Examples

### JavaScript (Node.js)

```javascript
const AIRPOINTS_API_KEY = process.env.AIRPOINTS_API_KEY;
const BASE_URL = 'https://airpoints.com/api/loyalty';

async function awardPoints(userId, points, actionType, reference, metadata = {}) {
  try {
    const response = await fetch(`${BASE_URL}/earn`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${AIRPOINTS_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        user_id: userId,
        points,
        action_type: actionType,
        external_reference: reference,
        metadata
      })
    });

    const data = await response.json();

    if (response.ok) {
      console.log(`✅ Awarded ${points} points. New balance: ${data.new_balance}`);
      return data;
    } else {
      console.error('❌ Failed to award points:', data.error);
      throw new Error(data.error);
    }
  } catch (error) {
    console.error('API Error:', error);
    throw error;
  }
}

// Usage example
await awardPoints(
  'user-uuid-here',
  100,
  'quest_complete',
  'quest-12345',
  { quest_name: 'Daily Login', difficulty: 'easy' }
);
```

### Python

```python
import requests
import os

AIRPOINTS_API_KEY = os.environ.get('AIRPOINTS_API_KEY')
BASE_URL = 'https://airpoints.com/api/loyalty'

def award_points(user_id, points, action_type, external_reference, metadata=None):
    headers = {
        'Authorization': f'Bearer {AIRPOINTS_API_KEY}',
        'Content-Type': 'application/json'
    }
    
    payload = {
        'user_id': user_id,
        'points': points,
        'action_type': action_type,
        'external_reference': external_reference,
        'metadata': metadata or {}
    }
    
    response = requests.post(f'{BASE_URL}/earn', json=payload, headers=headers)
    
    if response.status_code == 200:
        data = response.json()
        print(f"✅ Awarded {points} points. New balance: {data['new_balance']}")
        return data
    else:
        print(f"❌ Failed: {response.json()}")
        raise Exception(response.json().get('error'))

# Usage
award_points(
    user_id='user-uuid-here',
    points=100,
    action_type='quest_complete',
    external_reference='quest-12345',
    metadata={'quest_name': 'Daily Login'}
)
```

---

## Rate Limits

- **Default**: 60 requests per minute per partner
- **Headers** returned in each response:
  ```
  X-RateLimit-Limit: 60
  X-RateLimit-Remaining: 45
  X-RateLimit-Reset: 1645088400
  ```
- **429 Response**: Wait until `X-RateLimit-Reset` timestamp before retrying

### Best Practices

1. **Implement exponential backoff** for 429 errors
2. **Cache user balances** locally, refresh every 5 minutes
3. **Batch requests** when possible (contact us for bulk endpoint access)
4. **Monitor rate limit headers** and adjust request frequency

---

## Error Handling

### Common Errors

| Status | Error | Solution |
|--------|-------|----------|
| 401 | Invalid API key | Verify your partner key is correct |
| 429 | Rate limit exceeded | Wait and retry (see rate limit headers) |
| 400 | Invalid user_id | User doesn't exist in Airpoints system |
| 400 | Points out of range | Max 1,000,000 points per transaction |
| 500 | Server error | Retry with exponential backoff |

### Recommended Retry Logic

```javascript
async function awardPointsWithRetry(userId, points, actionType, maxRetries = 3) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await awardPoints(userId, points, actionType);
    } catch (error) {
      if (error.status === 429) {
        // Rate limited - wait and retry
        const waitTime = Math.pow(2, attempt) * 1000; // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, waitTime));
      } else if (error.status >= 500) {
        // Server error - retry
        await new Promise(resolve => setTimeout(resolve, 1000));
      } else {
        // Client error - don't retry
        throw error;
      }
    }
  }
  throw new Error('Max retries exceeded');
}
```

---

## Testing

### Test Users

Contact the Airpoints team to receive test user UUIDs for your sandbox environment.

### Test Checklist

- [ ] Award points successfully
- [ ] Handle rate limiting (send 61 requests in 1 minute)
- [ ] Handle invalid user_id (404 error)
- [ ] Handle invalid API key (401 error)
- [ ] Check user balance
- [ ] Retrieve transaction history

---

## Security Best Practices

1. **Never expose API keys** in client-side code
2. **Store API secret** in environment variables
3. **Rotate keys** every 90 days
4. **Use HTTPS** for all API calls
5. **Validate user_id** before calling API (prevent abuse)
6. **Log all transactions** for audit purposes

---

## Support

- **Documentation**: https://docs.airpoints.com
- **API Status**: https://status.airpoints.com
- **Support Email**: partners@airpoints.com
- **Discord**: https://discord.gg/airpoints

---

## Changelog

- **v1.0 (Feb 2026)**: Initial release
  - `/earn`, `/spend`, `/balance`, `/history` endpoints
  - Bearer token authentication
  - Rate limiting (60/min)

---

**End of Partner Integration Guide**
