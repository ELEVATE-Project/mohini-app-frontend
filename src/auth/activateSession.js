import { LANGUAGE_ENUMS } from "../pages/ShikshalokamVoiceChat/enum"
import { clearFromStorage } from "../services/storage_service"
import { setLanguage } from "../i18n"
import { useSiteDataSessionStore, useUserDataSessionStore, useChatDataSessionStore } from "../store"
import { decodeJwtPayload } from "./flowTokenStore"

// Makes the verified Elevate login the one this tab uses for this flow.
// A tab keeps its profile and conversation only for the same account on the same flow.
// The token itself is already saved in localStorage by saveFlowToken, shared by all tabs.
export function activateSession({ flow, token, profile, language, fresh = false }) {
  const selectedLanguage = useSiteDataSessionStore.getState().chatLanguage
  const chatLanguage = language || selectedLanguage || LANGUAGE_ENUMS.ENGLISH

  // Read the previous identity before clearFromStorage() resets the stores.
  const chatBefore = useChatDataSessionStore.getState()
  const previousAccountId = useUserDataSessionStore.getState().elevateUserId || null

  // The account id comes from the token, the verified source. The profile response may not carry an id.
  const tokenAccountId = decodeJwtPayload(token)?.data?.id
  const accountId = tokenAccountId != null ? String(tokenAccountId) : null

  const hasTabSession = Boolean(chatBefore.sessionId) && chatBefore.flow === flow
  const accountChanged = previousAccountId !== accountId

  // New session on fresh login, a different flow, no tab session, or a different account.
  const needsNewSession = fresh || !hasTabSession || accountChanged
  if (needsNewSession) clearFromStorage()

  const user = useUserDataSessionStore.getState()
  user.setAccessToken(token)
  if (needsNewSession) user.setProfileId(null)
  user.setElevateUserId(accountId)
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