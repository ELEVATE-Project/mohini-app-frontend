import { useEffect, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { BiLoader } from "react-icons/bi"
import { getFlowInfoApi } from "../../api/endpoints"
import { URL_PARAMS } from "../../constants/urls"
import { AUTH_EVENT_EXPIRED, GATE_STATUS, LOGIN_CONFIG } from "../../constants/auth"
import ROUTES from "../../url"
import { useChatDataSessionStore, useSiteDataSessionStore, useUserDataSessionStore } from "../../store"
import {
  clearFlowToken,
  decodeJwtPayload,
  getFlowToken,
  getTabFlow,
  hasGuestChoice,
  markGuestChoice,
  setTabFlow,
  tokenKey,
} from "../../auth/flowTokenStore"
import { verifyElevateToken } from "../../auth/verifyElevateToken"
import { activateSession } from "../../auth/activateSession"
import { buildWrapperLoginUrl } from "../../auth/wrapperUrl"
import LoginGate from "./LoginGate"

// True when this tab already has a session for this flow. The gate then does nothing,
// so a refresh restores the conversation with the identity it already had.
function tabHasSession(flow) {
  return getTabFlow() === flow && Boolean(useChatDataSessionStore.getState().sessionId)
}

// Clears this tab's identity and chat session. Shared localStorage data is not touched.
function resetTabSession(flow = null) {
  useUserDataSessionStore.setState(useUserDataSessionStore.getInitialState(), true)
  useChatDataSessionStore.setState(useChatDataSessionStore.getInitialState(), true)
  if (flow) useChatDataSessionStore.getState().setFlow(flow)
  setTabFlow(flow)
}

// Account id stored in a flow token, or null if the value is missing or malformed.
function accountIdFromStoredValue(rawValue) {
  try {
    const token = JSON.parse(rawValue)?.token
    const id = decodeJwtPayload(token)?.data?.id
    return id != null ? String(id) : null
  } catch {
    return null
  }
}

// Wraps COMMON_CHAT and decides, per flow and per tab, whether chat may render.
// Tab already has a session for this flow: restore it as it is.
// Valid token for this flow: start the tab as logged in.
// No token, not_required: chat renders as a guest.
// No token, optional: show LoginGate (Login or Continue as Guest).
// No token, mandatory: redirect to the wrapper.
export default function AuthGate({ children }) {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const flow = searchParams.get(URL_PARAMS.FLOW)
  const [reloadKey, setReloadKey] = useState(0)
  const [gate, setGate] = useState({ status: GATE_STATUS.LOADING })

  // 401 on the stored login. Only a tab that was logged in is reset and re-gated.
  // A guest tab that sent the shared token keeps its guest session.
  useEffect(() => {
    const onExpired = event => {
      if (event.detail?.flow !== flow) return
      if (!useUserDataSessionStore.getState().access_token) return
      resetTabSession(flow)
      setReloadKey(key => key + 1)
    }
    window.addEventListener(AUTH_EVENT_EXPIRED, onExpired)
    return () => window.removeEventListener(AUTH_EVENT_EXPIRED, onExpired)
  }, [flow])

  // Changes to this flow's token made by another tab.
  // - Logout (token removed): a logged-in tab clears its identity and goes to the home page.
  // - Another account logged in to this flow: a logged-in tab on a different account resets
  //   and re-runs the gate. Same-account replacements (token rotation) are ignored, so
  //   refreshes and profile-page returns keep the session. Guest tabs are never affected.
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

      const newAccountId = accountIdFromStoredValue(event.newValue)
      if (newAccountId !== String(tab.elevateUserId)) {
        resetTabSession(flow)
        setReloadKey(key => key + 1)
      }
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [flow, navigate])

  useEffect(() => {
    if (!flow) {
      setGate({ status: GATE_STATUS.READY })
      return
    }

    // Tab already has a session for this flow: keep it, with its original identity.
    if (tabHasSession(flow)) {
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

      const token = getFlowToken(flow)
      if (token) {
        try {
          const profile = await verifyElevateToken(token)
          if (!isCurrent()) return { status: GATE_STATUS.STALE }
          await activateSession({ flow, token, profile })
          if (!isCurrent()) return { status: GATE_STATUS.STALE }
          setTabFlow(flow)
          return { status: GATE_STATUS.READY }
        } catch (error) {
          if (!isCurrent()) return { status: GATE_STATUS.STALE }
          if (error?.response?.status === 401) clearFlowToken(flow)
        }
      }

      if (!isCurrent()) return { status: GATE_STATUS.STALE }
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