import { useUserDataSessionStore } from "../store"
import { getFlowToken } from "./flowTokenStore"

// The account token for a flow, but only for a tab that is logged in.
// A guest tab never sends the shared login, even when another tab is logged in to the same flow.
export function getTabAuthToken(flow) {
  if (!useUserDataSessionStore.getState().access_token) return null
  return getFlowToken(flow)
}