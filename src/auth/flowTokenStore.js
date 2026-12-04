// Per-flow Elevate token storage. Key: mitra_auth:<flow>
// Tokens live in localStorage so all tabs in the browser share a login per flow.
// Guest choices live in sessionStorage so they belong to one tab.
// expiresAt comes from the JWT exp claim (seconds), stored in milliseconds.

import { TOKEN_STORAGE } from "../constants/auth"

const { LOGIN_PREFIX, GUEST_CHOICE_PREFIX, TAB_FLOW_KEY } = TOKEN_STORAGE

// Tab-local fallback for guest choices, used when sessionStorage is unavailable.
const memoryGuestChoices = new Set()

export const tokenKey = flow => `${LOGIN_PREFIX}${flow}`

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

export function getFlowToken(flow) {
  if (!flow) return null
  try {
    const raw = localStorage.getItem(tokenKey(flow))
    if (!raw) return null
    const { token, expiresAt } = JSON.parse(raw)
    if (!token || Date.now() >= expiresAt) {
      localStorage.removeItem(tokenKey(flow))
      return null
    }
    return token
  } catch {
    return null
  }
}

// True when a valid, unexpired login exists for this flow.
export function hasFlowToken(flow) {
  return Boolean(getFlowToken(flow))
}

export function clearFlowToken(flow) {
  if (flow) localStorage.removeItem(tokenKey(flow))
}

// Logout for one flow only. Other flows stay logged in.
export function logoutFlow(flow) {
  clearFlowToken(flow)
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