import type { NextFunction, Request, Response } from 'express'

export type RateLimitOptions = {
  windowMs: number
  maxRequests: number
  message: string
  keyPrefix: string
}

type Bucket = { count: number; resetAt: number }

/** Creates an in-memory fixed-window IP rate limiter for Express routes. */
export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, Bucket>()

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
    const now = Date.now()
    if (buckets.size > 5000) {
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(key)
      }
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown'
    const key = `${options.keyPrefix}:${clientIp}`
    const existing = buckets.get(key)

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs })
      return next()
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
      res.setHeader('Retry-After', String(retryAfterSeconds))
      return res.status(429).json({ message: options.message })
    }

    existing.count += 1
    return next()
  }
}
