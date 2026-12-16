// Per-flow token storage.
// Access token: mitra_auth:<flow>. Refresh token: mitra_refresh:<flow>.
// Both live in localStorage, so all tabs in the browser share a login per flow.
// Guest choices and the tab flow live in sessionStorage, so they belong to one tab.
// An expired access token is not removed here. Removing a key fires a storage event that
// logs out other tabs, and expiry is handled by a refresh, not a logout.

import { TOKEN_STORAGE } from "../constants/auth"

const { LOGIN_PREFIX, GUEST_CHOICE_PREFIX , REFRESH_PREFIX, TAB_FLOW_KEY } = TOKEN_STORAGE


// Tab-local fallback for guest choices, used when sessionStorage is unavailable.
const memoryGuestChoices = new Set()

// Incremented on every logout. A refresh that started before a logout checks it and discards its result.
let logoutGeneration = 0

export const tokenKey = flow => `${LOGIN_PREFIX}${flow}`
const refreshKey = flow => `${REFRESH_PREFIX}${flow}`

export function decodeJwtPayload(token) {
  try {
    const payload = token.split(".")[1]
    if (!payload) return null
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/")
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4)
    return JSON.parse(atob(padded))
  } catch {
    return null
  }
}

export function getJwtExpiryMs(token) {
  const claims = decodeJwtPayload(token)
  return typeof claims?.exp === "number" ? claims.exp * 1000 : null
}

export function saveFlowToken(flow, token) {
  const expiresAt = getJwtExpiryMs(token)
  if (!flow || !token || !expiresAt) return false
  localStorage.setItem(tokenKey(flow), JSON.stringify({ token, expiresAt }))
  return true
}

// The stored access token for a flow, or null if it is missing or expired.
// An expired token is left in storage so the refresh can run without a logout event.
export function getFlowToken(flow) {
  if (!flow) return null
  try {
    const raw = localStorage.getItem(tokenKey(flow))
    if (!raw) return null
    const { token, expiresAt } = JSON.parse(raw)
    if (!token || Date.now() >= expiresAt) return null
    return token
  } catch {
    return null
  }
}

export function hasFlowToken(flow) {
  return Boolean(getFlowToken(flow))
}

export function clearFlowToken(flow) {
  if (flow) localStorage.removeItem(tokenKey(flow))
}

export function saveRefreshToken(flow, token) {
  if (!flow || !token) return false
  try {
    localStorage.setItem(refreshKey(flow), token)
    return true
  } catch {
    return false
  }
}

export function getRefreshToken(flow) {
  if (!flow) return null
  try {
    return localStorage.getItem(refreshKey(flow))
  } catch {
    return null
  }
}

export function clearRefreshToken(flow) {
  if (!flow) return
  try {
    localStorage.removeItem(refreshKey(flow))
  } catch {
    // nothing to clear
  }
}

export function currentLogoutGeneration() {
  return logoutGeneration
}

// Logout for one flow: removes its access and refresh tokens. Other flows stay logged in.
// Call logoutApi before this, while the refresh token is still available to send.
export function logoutFlow(flow) {
  logoutGeneration += 1
  clearFlowToken(flow)
  clearRefreshToken(flow)
}

// Guest choice is remembered for the browser tab session only.
export function markGuestChoice(flow) {
  if (!flow) return
  memoryGuestChoices.add(flow)
  try {
    sessionStorage.setItem(`${GUEST_CHOICE_PREFIX}${flow}`, "1")
  } catch {
    // Storage blocked: the memory fallback above still records the choice for this tab
  }
}

// Never throws. Checks memory first, then sessionStorage.
export function hasGuestChoice(flow) {
  if (!flow) return false
  if (memoryGuestChoices.has(flow)) return true
  try {
    return sessionStorage.getItem(`${GUEST_CHOICE_PREFIX}${flow}`) === "1"
  } catch {
    return false
  }
}

// Clears this tab's guest choice for a flow. Used by New chat and by logout.
export function clearGuestChoice(flow) {
  if (!flow) return
  memoryGuestChoices.delete(flow)
  try {
    sessionStorage.removeItem(`${GUEST_CHOICE_PREFIX}${flow}`)
  } catch {
    // sessionStorage unavailable: memory fallback already cleared
  }
}

// Which URL flow this tab's session belongs to. Per tab (sessionStorage).
export function getTabFlow() {
  try {
    return sessionStorage.getItem(TAB_FLOW_KEY)
  } catch {
    return null
  }
}

export function setTabFlow(flow) {
  try {
    if (flow) sessionStorage.setItem(TAB_FLOW_KEY, flow)
    else sessionStorage.removeItem(TAB_FLOW_KEY)
  } catch {
    // sessionStorage unavailable: the gate runs again on refresh
  }
}