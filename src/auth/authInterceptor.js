import { clearFlowToken, getFlowToken } from "./flowTokenStore"
import { getDeviceEmail } from "../utils/deviceId"

// Active flow is read from the URL, the same way the chat routes read it.
const currentFlow = () => new URLSearchParams(window.location.search).get("flow")

// Only the profile check decides whether the login is still valid.
const TOKEN_CHECK_PATHS = ["/api/get-profile-details/", "/api/profile/"]

// Endpoints that never get x-auth-token. Storymedia is excluded on purpose.
const NO_TOKEN_PATHS = ["/api/storymedia/"]

const matchesAny = (config, paths) => paths.some(path => (config?.url || "").includes(path))

// Only plain JSON objects get device_id added. Arrays, FormData and Blob are left alone.
const isPlainJsonBody = data =>
  !!data &&
  typeof data === "object" &&
  !Array.isArray(data) &&
  !(data instanceof FormData) &&
  !(data instanceof Blob)

// Attach to every axios instance that calls the Mitra backend.
export function attachAuthInterceptors(instance) {
  instance.interceptors.request.use(config => {
    // 1. device_id in JSON bodies is the stored profile email, the value the backend matches on.
    const deviceEmail = getDeviceEmail()
    if (deviceEmail && isPlainJsonBody(config.data) && !("device_id" in config.data)) {
      config.data = { ...config.data, device_id: deviceEmail }
    }

    // 2. Endpoints that never take an account token.
    if (matchesAny(config, NO_TOKEN_PATHS)) return config

    // 3. Account token, recorded so a later 401 is checked against the same login.
    const flow = currentFlow()
    const token = getFlowToken(flow)

    if (token) {
      config.headers = config.headers || {}
      config.headers["x-auth-token"] = token
      config.authFlow = flow
      config.authToken = token
    }

    return config
  })

  instance.interceptors.response.use(
    response => response,
    error => {
      const { authFlow, authToken } = error?.config || {}

      if (error?.response?.status === 401 && authToken && matchesAny(error.config, TOKEN_CHECK_PATHS)) {
        // Only clear the login this request used, and only if it is still the stored one.
        if (getFlowToken(authFlow) === authToken) {
          clearFlowToken(authFlow)
          window.dispatchEvent(new CustomEvent("mitra:auth-expired", { detail: { flow: authFlow } }))
        }
      }

      return Promise.reject(error)
    }
  )
}