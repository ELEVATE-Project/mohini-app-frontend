import { useMemo } from "react"
import { getStorageSlice } from "services/storage_service"
import { STORE_NAME_CONSTANTS } from "store/constants"

// Identity and chat state are per tab (sessionStorage).
// Site data (language, previous URL, SSO URL) stays shared (localStorage).
const STORAGE_BY_SLICE = {
  [STORE_NAME_CONSTANTS.USER_DATA]: "session",
  [STORE_NAME_CONSTANTS.CHAT_DATA]: "session",
  [STORE_NAME_CONSTANTS.SITE_DATA]: "localStorage",
}

/**
 * Custom hook to access a storage slice
 * @param {string} sliceName - Required. The name of the storage slice to retrieve
 * @returns {Object} The storage slice object
 */
export const useStorage = sliceName => {
  return useMemo(() => {
    let slice = getStorageSlice(sliceName, STORAGE_BY_SLICE[sliceName])
    return slice
  }, [sliceName])
}

export const useChatStorage = () => {
  return useStorage(STORE_NAME_CONSTANTS.CHAT_DATA)
}

export const useUserStorage = () => {
  return useStorage(STORE_NAME_CONSTANTS.USER_DATA)
}

export const useSiteStorage = () => {
  return useStorage(STORE_NAME_CONSTANTS.SITE_DATA)
}