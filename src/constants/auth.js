import { DEFAULT_COMPANY_SLUG } from "./session"

export const GUEST_CREDENTIALS = {
  COMPANY_SLUG: DEFAULT_COMPANY_SLUG,
  PASSWORD: "grit@123",
}

export const DEVICE = {
  ID_KEY: "mitra_unique_device_id",
  EMAIL_DOMAIN: "@shikshalokam.org",
}

export const TOKEN_STORAGE = {
  LOGIN_PREFIX: "mitra_auth:",
  GUEST_CHOICE_PREFIX: "mitra_guest:",
  TAB_FLOW_KEY:"mitra_tab_flow",
  REFRESH_PREFIX: "mitra_refresh:",
}

export const AUTH_EVENT_EXPIRED = "mitra:auth-expired"

// Requests whose 401 means the account login is no longer valid.
export const TOKEN_CHECK_PATHS = ["/api/get-profile-details/", "/api/profile/"]

// Requests that never receive the account token.
export const NO_TOKEN_PATHS = ["/api/storymedia/","/api/generate-access-token/"]

export const WS_CLOSE_CODE = {
  SERVER_REFUSED: 4009,
}

// Login policy values returned by flow-connection-info as login_config.
export const LOGIN_CONFIG = {
  MANDATORY: "mandatory",
  OPTIONAL: "optional",
  NOT_REQUIRED: "not_required",
}

// Gate status values used by AuthGate to decide what to render.
export const GATE_STATUS = {
  LOADING: "loading",
  READY: "ready",
  LOGIN: "login",
  REDIRECT: "redirect",
  STALE: "stale",
}

// Shared image URLs used across the app.
export const ILLUSTRATION_URL = "https://mohini-static.shikshalokam.org/fe-images/PNG/Shikshalokam/innovationpana-1@2x.png"
