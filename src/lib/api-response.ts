/**
 * API Response Utilities
 *
 * Standardized response format for all API endpoints
 */

import { NextResponse } from 'next/server'

export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: {
    message: string
    code?: string
    details?: any
  }
  meta?: {
    request_id?: string
    timestamp: string
    version?: string
  }
}

export interface PaginatedResponse<T> {
  items: T[]
  pagination: {
    page: number
    limit: number
    total: number
    total_pages: number
  }
}

/**
 * Create a successful API response
 */
export function apiSuccess<T>(
  data: T,
  status: number = 200,
  meta?: { request_id?: string; version?: string }
): NextResponse<ApiResponse<T>> {
  return NextResponse.json(
    {
      success: true,
      data,
      meta: {
        request_id: meta?.request_id,
        timestamp: new Date().toISOString(),
        version: meta?.version
      }
    } as ApiResponse<T>,
    { status }
  )
}

/**
 * Create an error API response
 */
export function apiError(
  message: string,
  status: number = 500,
  code?: string,
  details?: any,
  meta?: { request_id?: string }
): NextResponse<ApiResponse> {
  return NextResponse.json(
    {
      success: false,
      error: {
        message,
        code,
        details
      },
      meta: {
        request_id: meta?.request_id,
        timestamp: new Date().toISOString()
      }
    } as ApiResponse,
    { status }
  )
}

/**
 * Create a paginated response
 */
export function apiPaginated<T>(
  items: T[],
  page: number,
  limit: number,
  total: number,
  meta?: { request_id?: string }
): NextResponse<ApiResponse<PaginatedResponse<T>>> {
  return apiSuccess(
    {
      items,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit)
      }
    },
    200,
    meta
  )
}

/**
 * Common error responses
 */
export const errors = {
  unauthorized: (meta?: { request_id?: string }) =>
    apiError('Unauthorized', 401, 'UNAUTHORIZED', undefined, meta),
  
  forbidden: (meta?: { request_id?: string }) =>
    apiError('Forbidden', 403, 'FORBIDDEN', undefined, meta),
  
  notFound: (resource: string, meta?: { request_id?: string }) =>
    apiError(`${resource} not found`, 404, 'NOT_FOUND', undefined, meta),
  
  validation: (message: string, details?: any, meta?: { request_id?: string }) =>
    apiError(message, 400, 'VALIDATION_ERROR', details, meta),
  
  conflict: (message: string, meta?: { request_id?: string }) =>
    apiError(message, 409, 'CONFLICT', undefined, meta),
  
  server: (message: string = 'Internal server error', meta?: { request_id?: string }) =>
    apiError(message, 500, 'SERVER_ERROR', undefined, meta)
}
