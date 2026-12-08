import { apiClient } from "../client"
import { API_ENDPOINTS } from "../../constants/urls"
import { getTabAuthToken } from "../../auth/tabAuth"

export const loginApi = async data => {
  const response = await apiClient.post(API_ENDPOINTS.LOGIN, data)
  return response.data
}

// Logout is per flow. Only a tab that is logged in for the flow sends its token.
export const logoutApi = async () => {
  const response = await apiClient.post(API_ENDPOINTS.LOGOUT, {})
  return response.data
}