import { useSyncExternalStore } from "react"

const KEY = "sidebar"
const listeners = new Set<() => void>()

/** Runs in the page's head, so a sidebar left as icons is already narrow at the first paint. */
export const SIDEBAR_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="icons")document.documentElement.dataset.sidebar="icons"}catch{}`

const isIcons = () => document.documentElement.dataset.sidebar === "icons"
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function toggle() {
  const next = isIcons() ? "full" : "icons"
  document.documentElement.dataset.sidebar = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // Storage is blocked: the choice lasts until the page reloads.
  }
  listeners.forEach((l) => l())
}

/** Whether the sidebar shows icons only, remembered in this browser. The CSS reads it from `<html data-sidebar>`. */
export function useSidebar() {
  return {
    icons: useSyncExternalStore(subscribe, isIcons, () => false),
    toggle,
  }
}
