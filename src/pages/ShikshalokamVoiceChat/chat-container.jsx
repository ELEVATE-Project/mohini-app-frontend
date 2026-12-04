import { API_ENDPOINTS } from "../../constants/urls"
import { BiLoader } from "react-icons/bi"
import { getFlowInfoApi, loginApi } from "../../api/endpoints"
import { getIpLocation, getProfileDetails, getSessionDetails } from "../../services/api.service"
import { languageList } from "./enum"
import { setLanguage } from "../../i18n"
import { useChatStorage, useUserStorage } from "../../hooks/useStorage"
import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { useSiteDataSessionStore } from "store"
import DynamicVoiceChat from "./dynamic-voice-chat"
import ROUTES from "../../url"
import useSmartChatStorage from "../../hooks/useSmartChatStorage"
import useUrlFlow from "../../hooks/useUrlFlow"
import useUserDataSessionStore from "../../store/slices/userData/userDataSession"
import { getDeviceEmail, getDeviceId } from "../../utils/deviceId"

const GUEST_PASSWORD = "grit@123"

function ChatContainer() {
  const navigate = useNavigate()
  const { flow: urlFlow } = useUrlFlow()

  const [isLoading, setIsLoading] = useState(false)
  const isSetupInProgressRef = useRef(false)
  const userStore = useUserStorage()
  const chatStore = useChatStorage()
  const { setFirstName } = userStore.getState()

  const chatLanguage = useSiteDataSessionStore(state => state.chatLanguage)
  const companyName = userStore(state => state.companyName)
  const ipCity = userStore(state => state.ipCity)
  const ipCountry = userStore(state => state.ipCountry)
  const ipFetched = userStore(state => state.ipFetched)
  const ipState = userStore(state => state.ipState)
  const profileToUse = userStore(state => state.profileId)
  const sessionId = chatStore(state => state.sessionId)
  const setCompanyName = userStore(state => state.setCompanyName)
  const setDeviceId = userStore(state => state.setDeviceId)
  const setIpCity = userStore(state => state.setIpCity)
  const setIpCountry = userStore(state => state.setIpCountry)
  const setIpFetched = userStore(state => state.setIpFetched)
  const setIpState = userStore(state => state.setIpState)
  const setIpZipCode = userStore(state => state.setIpZipCode)
  const setIsNewChatOpen = chatStore(state => state.setIsNewChatOpen)
  const setProfileId = userStore(state => state.setProfileId)
  const setSessionId = chatStore(state => state.setSessionId)
  const setUserId = userStore(state => state.setUserId)

  const [chatHistory, setChatHistory, removeChatHistory, getChatHistory] = useSmartChatStorage()

  const accessToken = useUserDataSessionStore(state => state.access_token)

  const { data: flowInfo } = useQuery({
    queryKey: [API_ENDPOINTS.FLOW_CONNECTION_INFO, urlFlow],
    queryFn: () => getFlowInfoApi(urlFlow),
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  useEffect(() => {
    const chat_history = getChatHistory()
    const updated_chat_history = chat_history.filter(chat => chat.received)
    setChatHistory(updated_chat_history)
  }, [])

  // Mirrors the device identity into the store. The id itself comes only from utils/deviceId.
  function syncDeviceIdentity() {
    const id = getDeviceId()
    if (!id) return
    setDeviceId(id)
    setUserId(getDeviceEmail())
  }

  async function initialSetup() {
    try {
      const deviceId = getDeviceId()
      const customEmail = getDeviceEmail()
      if (!deviceId || !customEmail) throw new Error("device id unavailable")

      const body = {
        email: customEmail,
        company: "shikshalokamstaging",
        password: GUEST_PASSWORD,
        latest_flow: urlFlow,
        device_id: customEmail,
        other_params: {
          device_id: deviceId,
          city: ipCity || "",
          state: ipState || "",
          country: ipCountry || "",
        },
      }

      setIsLoading(true)

      // Logged-in users always call the profile API, with the token attached by the interceptor.
      // Guests call it only when no profile id is stored yet.
      const shouldFetchProfile = Boolean(accessToken) || !userStore.getState().profileId
      if (shouldFetchProfile) {
        const res = await getProfileDetails(body)
        if (res?.status === "error" && res?.message) {
          throw Object.assign(new Error(res.message), { status: res.status })
        }
        if (!res?.id) throw new Error("profile call returned no id")
        setProfileId(res.id)
      }

      if (!chatStore.getState().sessionId) {
        const session = await getSessionDetails()
        setSessionId(session.sessionid)
      }

      // Guests only. Logged-in users already have company and name from activateSession.
      if (!accessToken) {
        const response = await loginApi({
          email: customEmail,
          password: GUEST_PASSWORD,
        })

        if (response?.access_token) {
          setCompanyName(response?.company)
          setFirstName(response?.first_name)
        } else {
          window.location.reload()
        }
      }

      setIsLoading(false)
    } catch (error) {
      console.error("Error during initial setup:", error)
      if (error?.status === 409) {
        navigate(ROUTES.SHIKSHAGRAHA_REPOSITORY, {
          replace: true,
          state: { notice: "This account is linked to another user. Please contact support." },
          })
        return     
      }
      navigate(ROUTES.SHIKSHAGRAHA_REPOSITORY)
      setIsLoading(false)
    }
  }

  const setFinalLanguage = async () => {
    await initialSetup()
    const storedLanguage = chatLanguage || languageList[0].value
    setLanguage(storedLanguage)
  }

  useEffect(() => {
    if (!flowInfo) return

    // Setup is complete only when the Mitra profile id and the chat session both exist.
    const isSetupComplete = Boolean(profileToUse && sessionId)
    if (isSetupComplete || isSetupInProgressRef.current) {
      if (!ipFetched) setIpFetched(true)
      return
    }

    const runSetup = async () => {
      try {
        isSetupInProgressRef.current = true
        setIsLoading(true)
        setIsNewChatOpen(true)

        const locationData = await getIpLocation()
        if (locationData && locationData?.location) {
          setIpState(locationData?.location?.regionName)
          setIpCity(locationData?.location?.city)
          setIpCountry(locationData?.location?.country)
          setIpZipCode(locationData?.location?.zip)
        }
        syncDeviceIdentity()
        await setFinalLanguage()
      } finally {
        isSetupInProgressRef.current = false
        setIpFetched(true)
        setIsLoading(false)
      }
    }

    setIpFetched(false)
    runSetup()
  }, [accessToken, sessionId, profileToUse, flowInfo])

  return (
    <>
      {companyName && profileToUse && !isLoading && <DynamicVoiceChat />}
      {(isLoading || (!ipFetched && !companyName)) && (
        <div className="loader-load-spinner">
          <div className="div67">
            <BiLoader className="loader-rotate-loader loader-icon" />
          </div>
        </div>
      )}
    </>
  )
}

export default ChatContainer