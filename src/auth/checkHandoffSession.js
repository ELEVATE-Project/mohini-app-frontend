import { apiClient } from "../api/client"
import { API_ENDPOINTS } from "../constants/urls"

// Checks that a conversation handed over by another app (Saathi) can be opened, before it
// replaces the one in this tab. Throws on any request error, or when no such session is returned.
// The token is passed explicitly because the tab may not be logged in yet.
// This is not an access check: the backend decides who may read a session.
export async function checkHandoffSession(sessionId, token) {
  const response = await apiClient.get(API_ENDPOINTS.GET_CHAT_SESSION, {
    params: { session: sessionId },
    headers: { "x-auth-token": token },
  })
  if (!response?.data?.results?.length) throw new Error("Handed-over session not found")
}
