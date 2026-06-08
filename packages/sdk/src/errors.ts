/**
 * @airpoints/sdk - Error Handling Utilities
 */

import { AirpointsError } from './types'

export class AirpointsErrorImpl extends Error implements AirpointsError {
  code: string
  status: number
  originalError?: unknown

  constructor(message: string, code: string, status: number, originalError?: unknown) {
    super(message)
    this.code = code
    this.status = status
    this.originalError = originalError
    this.name = 'AirpointsError'
  }
}

export function createError(message: string, code: string, status: number, originalError?: unknown): AirpointsError {
  return new AirpointsErrorImpl(message, code, status, originalError)
}

export function handleApiError(response: Response, data: any): AirpointsError {
  const code = data?.code || `ERROR_${response.status}`
  const message = data?.error || data?.message || 'Unknown error occurred'
  return createError(message, code, response.status, data)
}

export function isAirpointsError(error: unknown): error is AirpointsError {
  return error instanceof Error && 'code' in error && 'status' in error
}

export function throwIfError(response: Response): Response {
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`)
  }
  return response
}
