import assert from 'node:assert/strict'
import test from 'node:test'
import { createRateLimiter } from './rateLimit.js'

function mockReq(ip: string) {
  return { ip, socket: { remoteAddress: ip } } as any
}

function mockRes() {
  const headers: Record<string, string> = {}
  return {
    statusCode: 200,
    body: null as unknown,
    headers,
    setHeader(name: string, value: string) { headers[name] = value },
    status(code: number) { this.statusCode = code; return this },
    json(payload: unknown) { this.body = payload; return this },
  } as any
}

test('allows requests up to maxRequests then blocks with 429', () => {
  const limiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 2,
    message: 'Too many tries.',
    keyPrefix: 'auth',
  })

  let nextCalls = 0
  limiter(mockReq('1.2.3.4'), mockRes(), () => { nextCalls++ })
  limiter(mockReq('1.2.3.4'), mockRes(), () => { nextCalls++ })
  assert.equal(nextCalls, 2)

  const blockedRes = mockRes()
  limiter(mockReq('1.2.3.4'), blockedRes, () => { nextCalls++ })
  assert.equal(nextCalls, 2)
  assert.equal(blockedRes.statusCode, 429)
  assert.ok(Number(blockedRes.headers['Retry-After']) >= 1)
  assert.deepEqual(blockedRes.body, { message: 'Too many tries.' })

  // Separate IP has its own bucket
  limiter(mockReq('5.6.7.8'), mockRes(), () => { nextCalls++ })
  assert.equal(nextCalls, 3)
})
