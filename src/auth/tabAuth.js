import { useUserDataSessionStore } from "../store"
import { decodeJwtPayload, getFlowToken } from "./flowTokenStore"

// The account token for a flow, only for a tab logged in as the same account that owns it.
// Guest tabs return null. A tab whose account no longer matches the shared token also gets null,
// so it never sends another account's token with its own profile and session.
export function getTabAuthToken(flow) {
  const tab = useUserDataSessionStore.getState()
  if (!tab.access_token || !tab.elevateUserId) return null

  const token = getFlowToken(flow)
  if (!token) return null

  const tokenAccountId = decodeJwtPayload(token)?.data?.id
  if (String(tokenAccountId) !== String(tab.elevateUserId)) return null

  return token
}