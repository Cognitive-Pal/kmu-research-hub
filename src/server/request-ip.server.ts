import { getRequestHeader } from "@tanstack/react-start/server"

/** The visitor's IP as Cloudflare reports it; null outside Workers. */
export const clientIp = () => getRequestHeader("cf-connecting-ip") ?? null
