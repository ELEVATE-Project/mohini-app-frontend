// Vite-only entry point (Plan B scaffolding). Mirrors src/index.js, which
// stays as CRA's entry - kept separate rather than renamed, so both build
// tools coexist. Vite's HTML-entry parser (distinct from its per-module
// transform pipeline) requires the file index.html directly references to
// have a .jsx/.tsx extension when it contains JSX, even though the same JSX
// inside plain .js files reached via import (like App.jsx) is handled fine by
// @vitejs/plugin-react's normal transform.
import React from "react"
import ReactDOM from "react-dom/client"
import "./index.css"
// Every stylesheet the app uses, loaded up front in the exact order CRA's
// single bundle loaded them (depth-first import order from release-2.3.2's
// src/index.js -> App.js). With lazy routes, each page's CSS would otherwise
// arrive only when that page is visited, so global rules (e.g. style.css's
// `body { font-family: Manrope }`) go missing on other pages and the cascade
// order changes with navigation history. Keep this list in this order; route
// files still import their own CSS, which Vite dedupes into this bundle.
import "./components/custom-style.css"
import "./pages/Login/commonPageStyle.css"
import "react-toastify/dist/ReactToastify.css"
import "./components/ToastMessage/toastmessage_style.css"
import "./pages/ai-creation/pages/shikshalokam-mitra/stylesheet/chatStyle.css"
import "./components/TnC/privacyPolicyPopup.css"
import "./style.css"
import "./components/TnC/privacyPolicyStyle.css"
import "./pages/ShikshalokamVoiceChat/shikshaChatStyle.css"
import "./storyPdf.css"
import "react-pdf/dist/Page/AnnotationLayer.css"
import "react-pdf/dist/Page/TextLayer.css"
import { BrowserRouter } from "react-router-dom"
import env from "./utils/env"

// Runtime env config (window._env_, see public/env-config.js) is loaded here
// as a dynamically-injected classic <script>, not a static <script> tag in
// index.html. Vite's build step requires type="module" on any local script
// src, but Vite's dev server refuses to treat a public/-resolved file as an
// ES module (its import-analysis explicitly rejects it, logging "Pre-transform
// error: ... should not be imported from source code") - the two requirements
// contradict each other for a single static HTML tag. Loading it at browser
// runtime instead sidesteps both: it's a plain GET request against Vite's
// normal public/ static-file serving, not routed through either its HTML
// build processing or its dev-server module graph.
function loadEnvConfig() {
  return new Promise(resolve => {
    const script = document.createElement("script")
    script.src = `${import.meta.env.BASE_URL}env-config.js`
    script.onload = resolve
    script.onerror = resolve // don't block app boot if the file is missing
    document.head.appendChild(script)
  })
}

// A redeploy deletes the previous build's hashed chunks, so a tab opened before
// the deploy fails to load any lazy route it hasn't visited yet. Vite fires
// vite:preloadError for that - reload once to pick up the new build. The
// timestamp guard stops a reload loop if the chunk is genuinely missing; the
// error then propagates to RouteErrorBoundary instead.
const PRELOAD_RELOAD_KEY = "vite-preload-reload-at"
window.addEventListener("vite:preloadError", event => {
  let lastReload = 0
  try {
    lastReload = Number(sessionStorage.getItem(PRELOAD_RELOAD_KEY)) || 0
  } catch {}
  if (Date.now() - lastReload < 10000) return

  try {
    sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(Date.now()))
  } catch {
    return // can't guard against a loop without storage - leave it to the error boundary
  }
  event.preventDefault()
  window.location.reload()
})

  window.addEventListener("pageshow", event => {
  if (event.persisted) window.location.reload()
})

// Redirect legacy /mohini paths to base URL. Ported from src/index.js (release-2.3.0) - the app
// moved off the /mohini subpath to root-path serving (see server.js/nginx.conf), so old bookmarked
// /mohini/* links need a client-side redirect to the equivalent root-path URL.
const pathname = window.location.pathname
if (pathname === "/mohini" || pathname.startsWith("/mohini/")) {
  const newPath = pathname.replace(/^\/mohini/, "") || "/"
  window.location.replace(newPath + window.location.search + window.location.hash)
} else {
  // App is imported only after env-config.js has run: modules in its graph
  // read env at top level (axios baseURL, i18n loadPath, constants), so a
  // static import would evaluate them before window._env_ exists and freeze
  // the defaults.
  loadEnvConfig()
    .then(() => import("./App"))
    .then(({ default: App }) => {
      const rootPath = env.ROOT_PATH() ? `/${env.ROOT_PATH().replace(/^\/|\/$/g, "")}` : ""

      const el = document.getElementById("root")
      const root = ReactDOM.createRoot(el)

      root.render(
        <BrowserRouter basename={rootPath}>
          <App />
        </BrowserRouter>
      )
    })
}
