import { useEffect, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { BiLoader } from "react-icons/bi"
import ROUTES from "../../url"
import { URL_PARAMS } from "../../constants/urls"
import { LANGUAGE_ENUMS } from "../ShikshalokamVoiceChat/enum"
import { activateSession } from "../../auth/activateSession"
import { checkHandoffSession } from "../../auth/checkHandoffSession"
import { clearFlowToken, clearRefreshToken, getFlowToken, saveFlowToken, saveRefreshToken, setTabFlow } from "../../auth/flowTokenStore"
import { markActivity } from "../../auth/sessionActivity"
import { verifyElevateToken } from "../../auth/verifyElevateToken"
import { useChatDataSessionStore, useUserDataSessionStore } from "../../store"

const SUPPORTED_LANGUAGES = Object.values(LANGUAGE_ENUMS)
// Session ids handed over in the URL: letters, digits, "-" and "_" only ("null" and "" are rejected).
const SESSION_ID_PATTERN = /^(?!null$)[A-Za-z0-9_-]{1,128}$/

// Return from the Elevate wrapper: /sso-mitra?flow=&accToken=&preferred_language=
// Return from Saathi:              /sso-mitra?flow=&accToken=&refToken=&sessionId=&preferred_language=
function SsoHandoff() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [failed, setFailed] = useState(false)
  const [sessionUnavailable, setSessionUnavailable] = useState(false)

  useEffect(() => {
    if (!failed) return
    const timer = setTimeout(() => navigate(ROUTES.SHIKSHAGRAHA_REPOSITORY, { replace: true }), 2500)
    return () => clearTimeout(timer)
  }, [failed])

  useEffect(() => {
    // Set by the cleanup when this handoff is superseded or the page unmounts.
    // A cancelled handoff must not write storage, activate a session, navigate, or show failure.
    let cancelled = false

    const flow = searchParams.get(URL_PARAMS.FLOW)
    const token = searchParams.get(URL_PARAMS.ACCESS_TOKEN)
    const refreshToken = searchParams.get("refToken")
    const requested = searchParams.get("preferred_language")
    const language = SUPPORTED_LANGUAGES.includes(requested) ? requested : undefined
    // Optional: an existing conversation handed over by Saathi. Restricted to a safe id format,
    // because it is later put into request URLs (e.g. getChatsFromDB builds ?session= by hand).
    const requestedSession = searchParams.get(URL_PARAMS.SESSION_ID)
    const sessionId = SESSION_ID_PATTERN.test(requestedSession || "") ? requestedSession : null

    console.log("[sso] start", { flow, hasToken: !!token, requested, language, hasSession: !!sessionId })

    async function run() {
      // Use the token from the URL if present, otherwise the one already stored for this flow
      const activeToken = token || getFlowToken(flow)
      if (!activeToken) throw new Error("No token in URL or storage")
      if (token) {
        saveFlowToken(flow, token)
        // The access token and refresh token are replaced together. A token-only handoff
        // must not keep a refresh token from an earlier login, because it may belong to another account.
        if (refreshToken) saveRefreshToken(flow, refreshToken)
        else clearRefreshToken(flow)
      }
      console.log("[sso] token saved", { fromUrl: !!token })

      const profile = await verifyElevateToken(activeToken)
      if (cancelled) return
      console.log("[sso] verified", { name: profile?.name })

      // Activating a different conversation clears the one in this tab, so check first that the
      // new one can be opened. On failure nothing is cleared and the previous chat stays.
      if (sessionId && sessionId !== useChatDataSessionStore.getState().sessionId) {
        try {
          await checkHandoffSession(sessionId, activeToken)
        } catch (error) {
          if (cancelled) return
          console.error("[sso] handed-over session unavailable", { message: error?.message, status: error?.response?.status })
          setSessionUnavailable(true)
          return
        }
        if (cancelled) return
      }

      await activateSession({ flow, token: activeToken, profile, language, fresh: false, sessionId })
      if (cancelled) return
      // Arriving here counts as activity. The idle clock is shared by all tabs and may hold an old value,
      // which would open the inactivity popup as soon as the chat loads.
      markActivity(true)
      console.log("[sso] session activated")

      navigate(`${ROUTES.COMMON_CHAT}?flow=${encodeURIComponent(flow)}`, { replace: true })
      console.log("[sso] navigated to common-chat")
    }

    run().catch(error => {
      // A superseded handoff's failure must not clear the newer session.
      if (cancelled) return
      console.error("[sso] FAILED", {
        message: error?.message,
        status: error?.response?.status,
        data: error?.response?.data,
        stack: error?.stack,
      })
      // Failed login resets only this tab: its flow token, tab flow, and identity/chat session.
      clearFlowToken(flow)
      setTabFlow(null)
      clearRefreshToken(flow)
      useUserDataSessionStore.setState(useUserDataSessionStore.getInitialState(), true)
      useChatDataSessionStore.setState(useChatDataSessionStore.getInitialState(), true)
      setFailed(true)
    })

    return () => {
      cancelled = true
    }
  }, [])

  if (failed) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center gap-2 text-slate-700">
        <p className="text-xl font-semibold">{t("ssoLoginFailed")}</p>
        <p className="text-sm">{t("ssoRedirectingHome")}</p>
      </div>
    )
  }

  if (sessionUnavailable) {
    // The session could not be read, so its return_url is unknown. Saathi is the previous page
    // in this tab, unless the link was opened in a new tab.
    const canGoBack = window.history.length > 1
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center gap-6 px-4 text-center text-slate-700">
        <p className="text-xl font-semibold">{t("sessionOpenFailed")}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => (canGoBack ? window.history.back() : navigate(ROUTES.SHIKSHAGRAHA_REPOSITORY, { replace: true }))}
            className="h-11 px-5 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium"
          >
            {canGoBack ? t("backToSaathiButton") : t("goToHome")}
          </button>
          <button type="button" onClick={() => window.location.reload()} className="h-11 px-5 rounded-lg bg-[#572E91] text-white font-medium">
            {t("tryAgain")}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="loader-load-spinner">
      <div className="div67">
        <BiLoader className="loader-rotate-loader loader-icon" />
      </div>
    </div>
  )
}

export default SsoHandoff