import { AirpointsSDK } from '../src/client'
import { AirpointsError } from '../src/errors'

// Mock fetch
global.fetch = jest.fn()

describe('AirpointsSDK', () => {
  let sdk: AirpointsSDK
  const mockConfig = {
    masterUrl: 'http://localhost:3000',
    masterApiKey: 'test-key',
    projectName: 'test-project',
  }

  beforeEach(() => {
    sdk = new AirpointsSDK(mockConfig)
    jest.clearAllMocks()
  })

  describe('Authentication', () => {
    it('should set and retrieve token', () => {
      const token = 'test-token-123'
      sdk.setToken(token)
      expect(sdk.getToken()).toBe(token)
    })

    it('should report authenticated status correctly', () => {
      expect(sdk.isAuthenticated()).toBe(false)
      sdk.setToken('token')
      expect(sdk.isAuthenticated()).toBe(true)
    })

    it('should throw error if no token set', async () => {
      await expect(sdk.getBalance()).rejects.toThrow('Not authenticated')
    })
  })

  describe('getBalance', () => {
    it('should fetch balance for authenticated user', async () => {
      sdk.setToken('token-123')
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ balance: 1000, tier: 'pro', multiplier: 1.25 }),
      })

      const balance = await sdk.getBalance()
      expect(balance.balance).toBe(1000)
      expect(balance.multiplier).toBe(1.25)
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/airpoints/balance'),
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            'Authorization': 'Bearer token-123',
          }),
        })
      )
    })

    it('should fetch balance for specific wallet_address', async () => {
      sdk.setToken('token-123')
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ balance: 500, tier: 'free', multiplier: 1.0 }),
      })

      await sdk.getBalance('0x1234567890abcdef')
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('wallet_address=0x1234567890abcdef'),
        expect.any(Object)
      )
    })

    it('should handle API errors', async () => {
      sdk.setToken('token-123')
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({ error: 'Wallet not found' }),
      })

      await expect(sdk.getBalance()).rejects.toThrow()
    })
  })

  describe('earnPoints', () => {
    it('should earn points with optional wallet_address', async () => {
      sdk.setToken('token-123')
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          newBalance: 1125,
          message: 'Earned 125 points',
        }),
      })

      const result = await sdk.earnPoints(100, 'quest', 'Completed quest', 'atlas', '0xabcd1234')
      expect(result.success).toBe(true)
      expect(result.newBalance).toBe(1125)
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/airpoints/earn'),
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('wallet_address'),
        })
      )
    })

    it('should validate positive amount', async () => {
      sdk.setToken('token-123')
      await expect(sdk.earnPoints(0, 'quest', 'test', 'atlas')).rejects.toThrow('must be greater than 0')
      await expect(sdk.earnPoints(-10, 'quest', 'test', 'atlas')).rejects.toThrow('must be greater than 0')
    })

    it('should apply multiplier on server side', async () => {
      sdk.setToken('token-123')
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          newBalance: 1125,
          message: 'Earned 125 points (100 × 1.25 multiplier)',
        }),
      })

      const result = await sdk.earnPoints(100, 'quest', 'test', 'atlas')
      expect(result.message).toContain('1.25')
    })
  })

  describe('redeemPoints', () => {
    it('should redeem points', async () => {
      sdk.setToken('token-123')
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          newBalance: 950,
          message: 'Redeemed 50 points',
        }),
      })

      const result = await sdk.redeemPoints(50, 'item_purchase', '0xabc')
      expect(result.success).toBe(true)
      expect(result.newBalance).toBe(950)
    })

    it('should validate amount', async () => {
      sdk.setToken('token-123')
      await expect(sdk.redeemPoints(0, 'reason')).rejects.toThrow()
    })

    it('should handle insufficient balance', async () => {
      sdk.setToken('token-123')
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ error: 'Insufficient balance' }),
      })

      await expect(sdk.redeemPoints(10000, 'reason')).rejects.toThrow()
    })
  })

  describe('getHistory', () => {
    it('should fetch transaction history', async () => {
      sdk.setToken('token-123')
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          transactions: [
            { id: '1', amount: 100, action_type: 'earn', created_at: '2026-02-13' },
          ],
          total: 1,
        }),
      })

      const history = await sdk.getHistory(50, 0, 'earn')
      expect(history.transactions.length).toBe(1)
      expect(history.total).toBe(1)
    })

    it('should support wallet_address parameter', async () => {
      sdk.setToken('token-123')
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ transactions: [], total: 0 }),
      })

      await sdk.getHistory(50, 0, undefined, '0x1234')
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('wallet_address=0x1234'),
        expect.any(Object)
      )
    })
  })

  describe('checkRole', () => {
    it('should check user role', async () => {
      sdk.setToken('token-123')
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ role: 'user', canEarn: true, canRedeem: true }),
      })

      const role = await sdk.checkRole()
      expect(role.role).toBe('user')
      expect(role.canEarn).toBe(true)
    })

    it('should support wallet_address parameter', async () => {
      sdk.setToken('token-123')
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ role: 'admin', isAdmin: true }),
      })

      await sdk.checkRole('0xwallet')
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('wallet_address=0xwallet'),
        expect.any(Object)
      )
    })
  })
})
