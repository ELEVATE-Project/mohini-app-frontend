import { SLICES_STORE_MAP } from "../store"
import axiosInstance from "../utils/axios"
import { useChatDataLocalStore, useChatDataSessionStore, useSiteDataLocalStore, useSiteDataSessionStore, useUserDataLocalStore, useUserDataSessionStore } from "../store"
import env from "../utils/env"
import { STORE_NAME_CONSTANTS } from "../store/constants"

/**
 * Gets a storage slice (Zustand store).
 * storageType "session" returns this tab's store (sessionStorage).
 * storageType "localStorage" returns the shared store (localStorage).
 * When storageType is not given, the accessToken no longer decides the store.
 * Chat and user slices default to session so each tab keeps its own identity.
 */
export const getStorageSlice = (sliceName, storageType = null) => {
  const SESSION_SLICES = [STORE_NAME_CONSTANTS.USER_DATA, STORE_NAME_CONSTANTS.CHAT_DATA]
  const storage =
    storageType === "localStorage"
      ? "local"
      : storageType === "session" || SESSION_SLICES.includes(sliceName)
        ? "session"
        : "local"
  return SLICES_STORE_MAP[storage][sliceName]
}

// Helper for exponential backoff with jitter
// This function calculates a delay time for retries using exponential backoff strategy.
// The delay increases exponentially with each attempt (baseDelay * 2^attempt),
// and a random jitter (up to 1000ms) is added to help avoid retry storms when many clients retry at once.
// The delay is capped at maxDelay milliseconds.
function exponentialBackoff(attempt, baseDelay = 1000, maxDelay = 30000) {
  const expDelay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay)
  const jitter = Math.random() * 1000
  return expDelay + jitter
}

// S3 upload with exponential backoff and retry logic
// This function uploads a file to S3 using a presigned URL, with retry logic for handling rate limiting (SlowDown) and network errors.
// On each failure, it waits for an exponentially increasing delay (with jitter) before retrying, up to maxRetries times.
// If the upload is successful, it returns the S3 URL. If all retries fail, it returns an empty string.
export const handleS3Upload = async (file, fileName, folderStructure, storyData, maxRetries = env.S3_UPLOAD_RETRY_NUM()) => {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      // Get a new presigned URL for each attempt
      const res = await axiosInstance.post("api/get-presigned-url/", {
        fileName: fileName,
        fileType: file.type,
        storyId: storyData?.id,
        folder_structure: folderStructure,
      })

      const { uploadUrl, s3Url } = res.data

      // Attempt to upload the file to S3
      const uploadResponse = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": file.type,
        },
        body: file,
      })

      // If upload is successful, return the S3 URL
      if (uploadResponse.ok) {
        return s3Url
      }

      // Handle S3 rate limiting (SlowDown)
      if (uploadResponse.status === 503) {
        const errorText = await uploadResponse.text()
        if (errorText.includes("SlowDown")) {
          if (attempt < maxRetries - 1) {
            const delay = exponentialBackoff(attempt)
            console.warn(`S3 rate limited (SlowDown), retrying in ${delay}ms... [attempt ${attempt + 1}]`)
            await new Promise(resolve => setTimeout(resolve, delay))
            continue
          }
        }
      }

      // Throw error for other failed uploads
      throw new Error(`Upload failed: ${uploadResponse.status}`)
    } catch (error) {
      // Retry on network errors or explicit SlowDown
      if (attempt < maxRetries - 1 && (error.message?.includes("SlowDown") || error.message === "Failed to fetch")) {
        const delay = exponentialBackoff(attempt)
        console.warn(`Upload error, retrying in ${delay}ms... [attempt ${attempt + 1}]`, error)
        await new Promise(resolve => setTimeout(resolve, delay))
        continue
      }
      // Log error and return empty string if all retries fail
      console.error("Error uploading to S3:", error)
      if (attempt === maxRetries - 1) return ""
    }
  }
  return ""
}

export function clearFromStorage() {
  try {
    console.log("clearing storage")
    // This tab's identity and chat state
    useChatDataSessionStore.setState(useChatDataSessionStore.getInitialState(), true)
    useUserDataSessionStore.setState(useUserDataSessionStore.getInitialState(), true)
    // Shared site state is cleared as before
    useSiteDataLocalStore.setState(useSiteDataLocalStore.getInitialState(), true)
    useSiteDataSessionStore.setState(useSiteDataSessionStore.getInitialState(), true)
    // Legacy shared login data from the old flow. Nothing reads it now.
    useUserDataLocalStore.setState(useUserDataLocalStore.getInitialState(), true)
    useChatDataLocalStore.setState(useChatDataLocalStore.getInitialState(), true)
  } catch (error) {
    console.error("Error while clearing: ", error)
  }
}
