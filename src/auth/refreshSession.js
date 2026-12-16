import { apiClient } from "../api/client"
import { useUserDataSessionStore } from "../store"
import { clearFlowToken, clearRefreshToken, currentLogoutGeneration, decodeJwtPayload, getRefreshToken, saveFlowToken } from "./flowTokenStore"

import { API_ENDPOINTS } from "../constants/urls"

const inFlight = new Map()

const accountIdOf = token => {
  const id = decodeJwtPayload(token)?.data?.id
  return id != null ? String(id) : null
}

// Renews the access token for a flow using its refresh token.
// Returns { ok: true, token } on success, or { ok: false, reason }:
//   no_refresh      no refresh token stored for this flow
//   rejected        the refresh token was refused (401/403). Both tokens are removed.
//   invalid         the response had no usable access token
//   account_changed the new token belongs to a different account than this tab
//   stale           a logout happened while the request was running
//   network         the request failed for a reason other than an auth rejection. The session is kept.
// Concurrent calls for the same flow share one request.
export function refreshAccessToken(flow) {
  if (inFlight.has(flow)) return inFlight.get(flow)

  const run = async () => {
    const refreshToken = getRefreshToken(flow)
    if (!refreshToken) return { ok: false, reason: "no_refresh" }

    const generation = currentLogoutGeneration()
    try {
      const response = await apiClient.post(API_ENDPOINTS.GENERATE_ACCESS_TOKEN_PATH, {
        refresh_token: refreshToken,
      })
      const newToken = response?.data?.result?.access_token
      if (!newToken || !accountIdOf(newToken)) return { ok: false, reason: "invalid" }
      // Stale if this tab logged out, or if any tab logged out or replaced the refresh token while the request ran.
      // The shared refresh token is the source of truth, so this also covers logout in another tab.
      if (generation !== currentLogoutGeneration() || getRefreshToken(flow) !== refreshToken) {
        return { ok: false, reason: "stale" }
      }

      const tab = useUserDataSessionStore.getState()
      // Checked before anything is written. A tab that already belongs to an account keeps it.
      if (tab.elevateUserId && accountIdOf(newToken) !== String(tab.elevateUserId)) {
        return { ok: false, reason: "account_changed" }
      }

      if (!saveFlowToken(flow, newToken)) return { ok: false, reason: "invalid" }
      if (tab.access_token) tab.setAccessToken(newToken)
      return { ok: true, token: newToken }
    } catch (error) {
      const status = error?.response?.status
      if (status === 401 || status === 403) {
        // Clear only credentials this request used. A login or logout in another tab may have changed them while the request was pending.
        if (getRefreshToken(flow) !== refreshToken || generation !== currentLogoutGeneration()) {
          return { ok: false, reason: "stale" }
        }
        clearRefreshToken(flow)
        clearFlowToken(flow)
        return { ok: false, reason: "rejected" }
      }
      return { ok: false, reason: "network" }
    }
  }

  const promise = run().finally(() => inFlight.delete(flow))
  inFlight.set(flow, promise)
  return promise
}
