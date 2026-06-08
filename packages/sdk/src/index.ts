/**
 * @airpoints/sdk - Main Entry Point
 * Export all public APIs
 */

export { AirpointsSDK, default } from './client'
export * from './types'
export { AirpointsError, AirpointsErrorImpl, createError, isAirpointsError } from './errors'

// Convenience export
export { AirpointsSDK as Airpoints }
