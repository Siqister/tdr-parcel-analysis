import { createHash, createHmac, timingSafeEqual } from "node:crypto"
import { Buffer } from "node:buffer"

const lifetime = 12 * 60 * 60
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" }

function screen(message = "", status = 200) {
  return new Response(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Log in</title>
  <style>
    body { margin:0; display:grid; place-items:center; min-height:100vh; font:15px system-ui,sans-serif; color:#131518 }
    form { display:grid; gap:12px; width:min(300px,90vw); position:relative }
    input,button { font:inherit; padding:12px 14px; border:1px solid #c5c9d0; border-radius:8px }
    button { background:#131518; color:white; border:none; cursor:pointer; font-weight:600 }
    button:hover { background:#33363d }
    :focus-visible { outline:2px solid #5356a5; outline-offset:2px }
    p { position:absolute; top:100%; font-size:14px; color:#ab2525 }
  </style>
</head>
<body>
  <form method="post" action="/login">
    <input type="password" name="password" aria-label="Password" placeholder="Password" autocomplete="current-password" required autofocus>
    <button>log in</button>
    ${message ? `<p role="alert">${message}</p>` : ""}
  </form>
</body>
</html>`, { status, headers: {
    ...headers, "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  } })
}

function signature(password, session) {
  return createHmac("sha256", password).update(session).digest()
}

function signedIn(request, password) {
  const cookie = request.headers.get("Cookie") || ""
  const match = cookie.match(/(?:^|;\s*)__Host-workshop=(\d+\.[a-f0-9-]{36})\.([a-f0-9]{64})(?:;|$)/)
  if (!match || parseInt(match[1], 10) <= Date.now()) return false
  return timingSafeEqual(signature(password, match[1]), Buffer.from(match[2], "hex"))
}

async function login(request, env, url) {
  if (request.headers.get("Origin") !== url.origin) return screen("Open the app and try again.", 403)
  const key = request.headers.get("CF-Connecting-IP") || "local"
  if (!(await env.LOGINS.limit({ key })).success) return screen("Too many attempts. Try again in a minute.", 429)
  const length = Number(request.headers.get("Content-Length"))
  if (!length || length > 4096 || request.headers.get("Content-Type")?.split(";")[0] !== "application/x-www-form-urlencoded") {
    return screen("Check the password and try again.", 400)
  }
  const supplied = new URLSearchParams(await request.text()).get("password") || ""
  const digest = value => createHash("sha256").update(value).digest()
  if (!timingSafeEqual(digest(supplied), digest(env.WORKSHOP_PASSWORD))) {
    return screen("Incorrect password. Try again.", 401)
  }
  const session = `${Date.now() + lifetime * 1000}.${crypto.randomUUID()}`
  const token = session + "." + signature(env.WORKSHOP_PASSWORD, session).toString("hex")
  return new Response(null, { status: 303, headers: {
    ...headers, Location: "/",
    "Set-Cookie": `__Host-workshop=${token}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${lifetime}`,
  } })
}

// Only a valid session can proceed to either static assets or scenario storage.
export async function requireLogin(request, env) {
  const url = new URL(request.url)
  if (url.protocol !== "https:" && url.hostname !== "127.0.0.1") {
    url.protocol = "https:"
    return Response.redirect(url, 303)
  }
  if (!env.WORKSHOP_PASSWORD?.trim()) return new Response("Login unavailable.", { status: 503, headers })
  if (url.pathname === "/login" && request.method === "POST") return login(request, env, url)
  if (signedIn(request, env.WORKSHOP_PASSWORD)) return null
  if (request.method === "GET" && ["/", "/index.html", "/login"].includes(url.pathname)) return screen()
  return Response.json({ error: "Log in again in a new tab, then retry here." }, { status: 401, headers })
}
