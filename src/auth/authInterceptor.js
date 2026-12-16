import { getFlowToken } from "./flowTokenStore"
import { getTabAuthToken } from "./tabAuth"
import { getDeviceEmail } from "../utils/deviceId"
import { NO_TOKEN_PATHS } from "../constants/auth"

// Active flow is read from the URL, the same way the chat routes read it.
const currentFlow = () => new URLSearchParams(window.location.search).get("flow")

const matchesAny = (config, paths) => paths.some(path => (config?.url || "").includes(path))

// Only plain JSON objects get device_id added. Arrays, FormData and Blob are left alone.
const isPlainJsonBody = data =>
  !!data &&
  typeof data === "object" &&
  !Array.isArray(data) &&
  !(data instanceof FormData) &&
  !(data instanceof Blob)&&
  !(data instanceof URLSearchParams)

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

    // 3. Account token. Only a tab that is logged in for this flow sends it.
    const flow = currentFlow()
    const token = getTabAuthToken(flow)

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

      // Any 401 on a request that carried this tab's token means the token was rejected.
      // Only the token that was sent is reported, and only while it is still the stored one.
      // AuthGate then refreshes the session, or sends the user to login.
      if (error?.response?.status === 401 && authToken && getFlowToken(authFlow) === authToken) {
        window.dispatchEvent(new CustomEvent("mitra:auth-expired", { detail: { flow: authFlow } }))
      }

      return Promise.reject(error)
    }
  )
}