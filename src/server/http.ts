import { NextResponse } from 'next/server'
import type { ErrorCode } from './contract'

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode,
    message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message)
  }
}

export const badRequest = (message: string, details?: Record<string, unknown>) =>
  new ApiError(400, 'VALIDATION_FAILED', message, details)
export const forbidden = (message: string) => new ApiError(403, 'FORBIDDEN', message)
export const notFound = (what: string) => new ApiError(404, 'NOT_FOUND', `${what} not found`)
export const conflict = (message: string) => new ApiError(409, 'CONFLICT', message)

export function fail(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) } },
      { status: error.status },
    )
  }
  console.error(error)
  return NextResponse.json({ error: { code: 'INTERNAL', message: 'Something went wrong' } }, { status: 500 })
}

export const item = <T>(data: T, status = 200) => NextResponse.json({ data }, { status })
export const array = <T>(data: T[]) => NextResponse.json({ data })

/** { data, meta } with limit (1-100, default 25) and offset taken from the query string. */
export function paged<T>(items: T[], url: URL) {
  const limit = clampInt(url.searchParams.get('limit'), 25, 1, 100)
  const offset = clampInt(url.searchParams.get('offset'), 0, 0, Number.MAX_SAFE_INTEGER)
  return NextResponse.json({
    data: items.slice(offset, offset + limit),
    meta: { total: items.length, limit, offset },
  })
}

function clampInt(raw: string | null, fallback: number, min: number, max: number) {
  const n = raw === null ? NaN : Number.parseInt(raw, 10)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text()
  if (!text.trim()) return {}
  try {
    const parsed: unknown = JSON.parse(text)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>
  } catch {
    // fall through
  }
  throw badRequest('Request body must be a JSON object')
}

// ---- small validators for request bodies
export function str(body: Record<string, unknown>, key: string, required = true): string | undefined {
  const v = body[key]
  if (v === undefined || v === null) {
    if (required) throw badRequest(`${key} is required`)
    return undefined
  }
  if (typeof v !== 'string' || (required && !v.trim())) throw badRequest(`${key} must be a non-empty string`)
  return v
}
export function oneOf<T extends string>(body: Record<string, unknown>, key: string, values: readonly T[], required = true): T | undefined {
  const v = str(body, key, required)
  if (v === undefined) return undefined
  if (!values.includes(v as T)) throw badRequest(`${key} must be one of ${values.join(', ')}`)
  return v as T
}
export function num(body: Record<string, unknown>, key: string, required = false): number | undefined {
  const v = body[key]
  if (v === undefined || v === null) {
    if (required) throw badRequest(`${key} is required`)
    return undefined
  }
  if (typeof v !== 'number' || !Number.isFinite(v)) throw badRequest(`${key} must be a number`)
  return v
}
export function strings(body: Record<string, unknown>, key: string): string[] | undefined {
  const v = body[key]
  if (v === undefined) return undefined
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) throw badRequest(`${key} must be a list of strings`)
  return v as string[]
}
export function bool(body: Record<string, unknown>, key: string): boolean | undefined {
  const v = body[key]
  if (v === undefined) return undefined
  if (typeof v !== 'boolean') throw badRequest(`${key} must be true or false`)
  return v
}
export function timestamp(body: Record<string, unknown>, key: string): string | null | undefined {
  const v = body[key]
  if (v === undefined) return undefined
  if (v === null) return null
  if (typeof v !== 'string' || Number.isNaN(Date.parse(v))) throw badRequest(`${key} must be an ISO 8601 date and time`)
  return new Date(v).toISOString()
}

// ---- route wrapper
export type Ctx = { request: Request; url: URL; params: Record<string, string> }
type NextCtx = { params: Promise<Record<string, string>> }

/** Wraps a handler so thrown ApiErrors become the contract's error response. */
export function route(handler: (ctx: Ctx) => Promise<Response> | Response) {
  return async (request: Request, next: NextCtx): Promise<Response> => {
    try {
      return await handler({ request, url: new URL(request.url), params: (await next?.params) ?? {} })
    } catch (error) {
      return fail(error)
    }
  }
}

/**
 * Who is calling. There is no login yet: the caller is Alex Morgan unless the
 * x-employee-id header names another seeded employee (handy for testing the
 * admin and captain actions).
 */
export function callerId(request: Request): string {
  return request.headers.get('x-employee-id')?.trim() || 'emp-alex-morgan'
}
