import { LANGUAGE_ENUMS } from "../pages/ShikshalokamVoiceChat/enum"
import { clearFromStorage } from "../services/storage_service"
import { setLanguage } from "../i18n"
import { useSiteDataSessionStore, useUserDataSessionStore, useChatDataSessionStore } from "../store"

// Makes the verified Elevate login the one this tab uses for this flow.
// Identity, profile and session are written to this tab's sessionStorage stores.
// The token itself is already saved in localStorage by saveFlowToken, shared by all tabs.
// Language stays in the site store, as before.
export function activateSession({ flow, token, profile, language, fresh = false }) {
  const selectedLanguage = useSiteDataSessionStore.getState().chatLanguage
  const chatLanguage = language || selectedLanguage || LANGUAGE_ENUMS.ENGLISH

  const chatBefore = useChatDataSessionStore.getState()
  const isSameFlow = chatBefore.flow === flow
  const hasTabSession = Boolean(chatBefore.sessionId) && isSameFlow

  // A tab keeps its existing session for the same flow. Start a new one only on fresh login,
  // a different flow, or when this tab has no session yet.
  const needsNewSession = fresh || !hasTabSession
  if (needsNewSession) clearFromStorage()

  const user = useUserDataSessionStore.getState()
  user.setAccessToken(token)
  if (needsNewSession) user.setProfileId(null)
  user.setElevateUserId(profile?.id ? String(profile.id) : null)
  user.setFirstName(profile?.name || "")
  user.setCompanyName(profile?.organizations?.[0]?.code || "")
  user.setState(profile?.state?.label || "")
  user.setAcceptedTnC(true)

  const chat = useChatDataSessionStore.getState()
  chat.setFlow(flow)
  chat.setIsNewChatOpen(true)

  // Needed so LanguageGuard lets the chat route render.
  const site = useSiteDataSessionStore.getState()
  site.setChatLanguage(chatLanguage)
  site.setHasSelectedLanguage(true)
  setLanguage(chatLanguage)
}