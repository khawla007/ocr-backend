/**
 * Input Sanitization Utilities
 *
 * Safe handling of user input to prevent injection attacks
 */

/**
 * Sanitize a string for SQL LIKE queries
 * Removes special characters that could be used for SQL injection
 */
export function sanitizeLikeQuery(input: string): string {
  return input
    .replace(/[%_\\]/g, '\\$&') // Escape LIKE wildcards
    .replace(/['";]/g, '') // Remove potentially dangerous characters
    .trim()
    .slice(0, 100) // Limit length
}

/**
 * Sanitize search query for multiple fields
 * Returns safe version for use in SQL queries
 */
export function sanitizeSearchQuery(input: string): string {
  return sanitizeLikeQuery(input)
}

/**
 * Validate and sanitize email
 */
export function sanitizeEmail(email: string): string {
  return email
    .toLowerCase()
    .trim()
    .slice(0, 255)
}

/**
 * Sanitize passport number
 */
export function sanitizePassportNumber(passport: string): string {
  return passport
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 20)
}

/**
 * Sanitize phone number
 */
export function sanitizePhoneNumber(phone: string): string {
  return phone
    .replace(/[^\d+\-() ]/g, '')
    .slice(0, 20)
}

/**
 * Sanitize text input (names, addresses, etc.)
 */
export function sanitizeText(input: string, maxLength: number = 500): string {
  return input
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/['"]/g, '') // Remove quotes
    .trim()
    .slice(0, maxLength)
}

/**
 * Escape SQL LIKE pattern properly
 * Use this when building raw SQL queries
 */
export function escapeLikePattern(pattern: string): string {
  return pattern.replace(/[%_\\]/g, '\\$&')
}

/**
 * Validate UUID format
 */
export function isValidUUID(str: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  return uuidRegex.test(str)
}

/**
 * Validate date string format
 */
export function isValidDate(str: string): boolean {
  const date = new Date(str)
  return date instanceof Date && !isNaN(date.getTime())
}

/**
 * Validate future date
 */
export function isFutureDate(str: string): boolean {
  const date = new Date(str)
  return date instanceof Date && !isNaN(date.getTime()) && date > new Date()
}
