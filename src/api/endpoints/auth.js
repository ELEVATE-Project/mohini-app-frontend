import { apiClient } from "../client"
import { API_ENDPOINTS } from "constants/urls"
import { getTabAuthToken } from "../../auth/tabAuth"

/**
 * Login API endpoint
 * @param {Object} data - Login credentials
 * @param {string} data.email - User email address
 * @param {string} data.password - User password
 * @returns {Promise<Object>} Response data containing access token and user information
 */
export const loginApi = async data => {
  const response = await apiClient.post(API_ENDPOINTS.LOGIN, data)
  return response.data
}

// Ends the Elevate session for one flow. Sends this tab's token for the flow, if the tab is logged in.
// Call this before the token is removed from storage.
export const logoutApi = async flow => {
  const token = getTabAuthToken(flow)
  const config = token ? { headers: { "x-auth-token": token } } : undefined
  const response = await apiClient.post(API_ENDPOINTS.LOGOUT, {}, config)
  return response.data
}