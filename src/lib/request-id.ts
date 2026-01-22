/**
 * Request ID Middleware
 *
 * Generates and tracks request IDs for debugging and logging
 */

import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'

/**
 * Get or generate request ID from headers
 */
export function getRequestId(request: NextRequest): string {
  // Check existing request ID from headers
  const existingId = request.headers.get('x-request-id') || 
                     request.headers.get('x-correlation-id')
  
  if (existingId) {
    return existingId
  }
  
  // Generate new UUID
  return randomUUID()
}

/**
 * Add request ID to response headers
 */
export function addRequestIdToResponse(response: NextResponse, requestId: string): NextResponse {
  response.headers.set('x-request-id', requestId)
  return response
}

/**
 * Wrap a response with request ID in both headers and body
 */
export function withRequestId(
  request: NextRequest,
  response: NextResponse,
  requestId?: string
): NextResponse {
  const id = requestId || getRequestId(request)
  return addRequestIdToResponse(response, id)
}

/**
 * Middleware factory to add request ID to all responses
 */
export function createRequestIdMiddleware() {
  return function middleware(request: NextRequest) {
    const requestId = getRequestId(request)
    const response = NextResponse.next()
    return addRequestIdToResponse(response, requestId)
  }
}
