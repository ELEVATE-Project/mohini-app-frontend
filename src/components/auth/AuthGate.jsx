import { useEffect, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { BiLoader } from "react-icons/bi"
import { getFlowInfoApi } from "../../api/endpoints"
import { URL_PARAMS } from "../../constants/urls"
import { AUTH_EVENT_EXPIRED, GATE_STATUS, LOGIN_CONFIG } from "../../constants/auth"
import ROUTES from "../../url"
import { useChatDataSessionStore, useSiteDataSessionStore, useUserDataSessionStore } from "../../store"
import {
  decodeJwtPayload,
  getFlowToken,
  getRefreshToken,
  getTabFlow,
  hasGuestChoice,
  markGuestChoice,
  setTabFlow,
  tokenKey,
} from "../../auth/flowTokenStore"
import { refreshAccessToken } from "../../auth/refreshSession"
import { verifyElevateToken } from "../../auth/verifyElevateToken"
import { activateSession } from "../../auth/activateSession"
import { buildWrapperLoginUrl } from "../../auth/wrapperUrl"
import { clearActivity } from "../../auth/sessionActivity"
import LoginGate from "./LoginGate"

// Account id inside a token, as a string, or null.
function accountIdOf(token) {
  const id = decodeJwtPayload(token)?.data?.id
  return id != null ? String(id) : null
}

// The token from a storage event value, or null if it cannot be read.
function tokenFromStoredValue(rawValue) {
  try {
    return JSON.parse(rawValue)?.token ?? null
  } catch {
    return null
  }
}

// True when this tab can be restored as it is.
// A guest session needs no token. A logged-in session needs a valid token for this flow
// that belongs to the same account. An expired token is never restored.
function tabSessionIsValid(flow) {
  if (getTabFlow() !== flow || !useChatDataSessionStore.getState().sessionId) return false
  const tab = useUserDataSessionStore.getState()
  if (!tab.access_token) return true
  const token = getFlowToken(flow)
  return Boolean(token) && accountIdOf(token) === String(tab.elevateUserId)
}

// Clears this tab's identity and chat session. Shared localStorage data is not touched.
function resetTabSession(flow = null) {
  clearActivity()
  useUserDataSessionStore.setState(useUserDataSessionStore.getInitialState(), true)
  useChatDataSessionStore.setState(useChatDataSessionStore.getInitialState(), true)
  if (flow) useChatDataSessionStore.getState().setFlow(flow)
  setTabFlow(flow)
}

// Verifies a token and activates the tab with it. Returns false if this resolution was superseded or the token is rejected.
async function restoreWith(flow, token, isCurrent) {
  try {
    const profile = await verifyElevateToken(token)
    if (!isCurrent()) return false
    await activateSession({ flow, token, profile })
    return isCurrent()
  } catch {
    return false
  }
}

// Wraps COMMON_CHAT and decides, per flow and per tab, whether chat may render.
// Tab session still valid: restore it as it is.
// Stored token valid: start the tab as logged in.
// Token expired but a refresh token exists: renew the access token, then start as logged in.
// No usable session: not_required renders as a guest, optional shows LoginGate, mandatory redirects to the wrapper.
export default function AuthGate({ children }) {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const flow = searchParams.get(URL_PARAMS.FLOW)
  const [reloadKey, setReloadKey] = useState(0)
  const [gate, setGate] = useState({ status: GATE_STATUS.LOADING })

  // 401 on a request that carried this tab's login. Renew the access token with the refresh token.
  // Only a rejected or missing refresh token ends the session. A network failure keeps it.
  // A renewal that finishes after this tab switched accounts is ignored: the storage handler already owns the tab.
  useEffect(() => {
    const onExpired = async event => {
      if (event.detail?.flow !== flow) return
      const tab = useUserDataSessionStore.getState()
      if (!tab.access_token) return
      const accountAtStart = String(tab.elevateUserId)

      const refreshed = await refreshAccessToken(flow)
      if (refreshed.ok || ["network", "stale", "account_changed"].includes(refreshed.reason)) return

      // Another tab may have switched this tab to a different account while the renewal was pending.
      if (String(useUserDataSessionStore.getState().elevateUserId) !== accountAtStart) return

      resetTabSession(flow)
      setReloadKey(key => key + 1)
    }
    window.addEventListener(AUTH_EVENT_EXPIRED, onExpired)
    return () => window.removeEventListener(AUTH_EVENT_EXPIRED, onExpired)
  }, [flow])

  // Changes to this flow's token made by another tab.
  // - Logout (token removed): a logged-in tab clears its identity and goes to the home page.
  // - Another account logged in to this flow: a logged-in tab on a different account resets and re-runs the gate.
  // - Same account (a refresh in another tab): the tab copy of the token is updated and the conversation is kept.
  // Guest tabs are never affected.
  useEffect(() => {
    if (!flow) return
    const key = tokenKey(flow)
    const onStorage = event => {
      if (event.key !== key) return
      const tab = useUserDataSessionStore.getState()
      if (!tab.access_token) return

      if (event.newValue === null) {
        resetTabSession()
        navigate(ROUTES.SHIKSHAGRAHA_REPOSITORY, { replace: true })
        return
      }

      const newToken = tokenFromStoredValue(event.newValue)
      if (accountIdOf(newToken) !== String(tab.elevateUserId)) {
        resetTabSession(flow)
        setReloadKey(key => key + 1)
        return
      }
      if (newToken && newToken !== tab.access_token) tab.setAccessToken(newToken)
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [flow, navigate])

  useEffect(() => {
    if (!flow) {
      setGate({ status: GATE_STATUS.READY })
      return
    }

    // Tab session still valid: restore it with its original identity.
    if (tabSessionIsValid(flow)) {
      // Keep the tab copy in step with the shared token, for example after another tab refreshed it.
      const token = getFlowToken(flow)
      const tab = useUserDataSessionStore.getState()
      if (token && tab.access_token && token !== tab.access_token) tab.setAccessToken(token)
      setGate({ status: GATE_STATUS.READY })
      return
    }

    let cancelled = false
    // Shared-state writes are allowed only while this resolution is still the current one.
    const isCurrent = () => !cancelled
    setGate({ status: GATE_STATUS.LOADING })

    async function resolve() {
      let loginConfig
      try {
        const info = await getFlowInfoApi(flow)
        loginConfig = info?.login_config
      } catch {
        if (isCurrent()) resetTabSession(flow)
        return { status: GATE_STATUS.READY }
      }

      if (!loginConfig || loginConfig === LOGIN_CONFIG.NOT_REQUIRED) {
        if (isCurrent()) resetTabSession(flow)
        return { status: GATE_STATUS.READY }
      }

      // 1. The stored access token, if it is still valid.
      const stored = getFlowToken(flow)
      if (stored && (await restoreWith(flow, stored, isCurrent))) {
        if (!isCurrent()) return { status: GATE_STATUS.STALE }
        setTabFlow(flow)
        return { status: GATE_STATUS.READY }
      }
      if (!isCurrent()) return { status: GATE_STATUS.STALE }

      // 2. The access token has expired or is missing. Renew it with the refresh token.
      if (getRefreshToken(flow)) {
        const refreshed = await refreshAccessToken(flow)
        if (!isCurrent()) return { status: GATE_STATUS.STALE }
        if (refreshed.ok && (await restoreWith(flow, refreshed.token, isCurrent))) {
          if (!isCurrent()) return { status: GATE_STATUS.STALE }
          setTabFlow(flow)
          return { status: GATE_STATUS.READY }
        }
        if (!isCurrent()) return { status: GATE_STATUS.STALE }
      }

      // 3. No usable session: login path.
      resetTabSession(flow)
      if (loginConfig === LOGIN_CONFIG.MANDATORY) return { status: GATE_STATUS.REDIRECT }
      if (hasGuestChoice(flow)) return { status: GATE_STATUS.READY }
      return { status: GATE_STATUS.LOGIN }
    }

    resolve().then(next => {
      if (cancelled || next.status === GATE_STATUS.STALE) return
      if (next.status === GATE_STATUS.REDIRECT) {
        const preferredLanguage = useSiteDataSessionStore.getState().chatLanguage
        window.location.href = buildWrapperLoginUrl({ flow, preferredLanguage })
        return
      }
      setGate(next)
    })

    return () => {
      cancelled = true
    }
  }, [flow, reloadKey])

  if (gate.status === GATE_STATUS.LOADING || gate.status === GATE_STATUS.REDIRECT) {
    return (
      <div className="loader-load-spinner">
        <div className="div67">
          <BiLoader className="loader-rotate-loader loader-icon" />
        </div>
      </div>
    )
  }

  if (gate.status === GATE_STATUS.LOGIN) {
    return (
      <LoginGate
        flow={flow}
        onContinueAsGuest={() => {
          markGuestChoice(flow)
          setGate({ status: GATE_STATUS.READY })
        }}
      />
    )
  }

  return children
}