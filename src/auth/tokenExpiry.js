import { decodeJwtPayload } from "./flowTokenStore"

// Treat a token as expired slightly early, so a request does not start with a token that is about to expire.
const EXPIRY_MARGIN_MS = 30 * 1000

// True when the token is missing, malformed, or expires within the margin.
export function isTokenExpired(token, marginMs = EXPIRY_MARGIN_MS) {
  if (!token) return true
  const claims = decodeJwtPayload(token)
  if (typeof claims?.exp !== "number") return true
  return Date.now() + marginMs >= claims.exp * 1000
}