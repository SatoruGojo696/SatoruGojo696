const SITE_ORIGIN = "https://satorugojo696.github.io";
const REPOSITORY = "SatoruGojo696/SatoruGojo696";
const ALLOWED_PATHS = new Set(["content.jsonc", "locked-games/games.json"]);
const encoder = new TextEncoder();

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type":"application/json; charset=utf-8", ...extra } });
}
function corsHeaders(origin) {
  if (origin !== SITE_ORIGIN) return {};
  return {
    "Access-Control-Allow-Origin": SITE_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}
function base64url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function decodeBase64url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
async function signingKey(secret, usages) {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name:"HMAC", hash:"SHA-256" }, false, usages);
}
async function issueSession(email, secret) {
  const header = base64url(encoder.encode(JSON.stringify({alg:"HS256",typ:"JWT"})));
  const payload = base64url(encoder.encode(JSON.stringify({sub:email,aud:"vertex3-game-publisher",iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600})));
  const unsigned = header + "." + payload;
  const signature = await crypto.subtle.sign("HMAC", await signingKey(secret, ["sign"]), encoder.encode(unsigned));
  return unsigned + "." + base64url(new Uint8Array(signature));
}
async function verifySession(token, secret) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const unsigned = parts[0] + "." + parts[1];
    const valid = await crypto.subtle.verify("HMAC", await signingKey(secret, ["verify"]), decodeBase64url(parts[2]), encoder.encode(unsigned));
    if (!valid) return false;
    const payload = JSON.parse(new TextDecoder().decode(decodeBase64url(parts[1])));
    return payload.aud === "vertex3-game-publisher" && payload.exp > Math.floor(Date.now()/1000) && !!payload.sub;
  } catch { return false; }
}
function base64Utf8(value) {
  const bytes = encoder.encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
function connectPage(token) {
  const safeToken = JSON.stringify(token);
  return new Response(`<!doctype html><meta charset="utf-8"><title>Vertex 3 connected</title><body style="background:#10131b;color:#eef2fa;font:16px system-ui;display:grid;place-items:center;min-height:90vh"><main style="text-align:center"><h2>Vertex 3 publisher connected</h2><p>You can close this window and return to your DEV Console.</p></main><script>const token=${safeToken};if(window.opener){window.opener.postMessage({type:"vertex3-publisher-auth",token},${JSON.stringify(SITE_ORIGIN)});window.close();}</script></body>`, { headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"} });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    if (origin && origin !== SITE_ORIGIN) return new Response("Origin not allowed.", {status:403});
    if (request.method === "OPTIONS") {
      if (origin !== SITE_ORIGIN) return new Response(null,{status:403});
      return new Response(null,{status:204,headers:corsHeaders(origin)});
    }
    if (url.pathname === "/health" && request.method === "GET") return json({ok:true,service:"vertex3-game-publisher"});
    if (url.pathname === "/connect" && request.method === "GET") {
      if (!ctx.access) return new Response("Cloudflare Access sign-in is required for this route.",{status:403});
      const identity = await ctx.access.getIdentity();
      if (!identity?.email) return new Response("Could not verify the signed-in email.",{status:403});
      if (!env.SESSION_SECRET) return new Response("Worker setup is incomplete: SESSION_SECRET is missing.",{status:500});
      return connectPage(await issueSession(identity.email,env.SESSION_SECRET));
    }
    if (url.pathname === "/publish" && request.method === "POST") {
      const headers = corsHeaders(origin);
      if (!origin || origin !== SITE_ORIGIN) return json({ok:false,error:"Requests must come from the Vertex 3 site."},403);
      const authorization = request.headers.get("Authorization") || "";
      const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
      if (!env.SESSION_SECRET || !(await verifySession(token,env.SESSION_SECRET))) return json({ok:false,error:"Your Cloudflare sign-in expired. Connect again."},401,headers);
      if (!env.GITHUB_TOKEN) return json({ok:false,error:"Worker setup is incomplete: GITHUB_TOKEN is missing."},500,headers);
      let body;
      try { body = await request.json(); } catch { return json({ok:false,error:"Invalid request body."},400,headers); }
      const path = String(body.path || "");
      const content = String(body.content || "");
      if (!ALLOWED_PATHS.has(path)) return json({ok:false,error:"That file is not allowed to be changed."},403,headers);
      if (content.length > 900000) return json({ok:false,error:"The game list is too large."},413,headers);
      let parsed;
      try { parsed = JSON.parse(content); } catch { return json({ok:false,error:"The submitted game list is not valid JSON."},400,headers); }
      const games = path === "content.jsonc" ? parsed?.games : parsed;
      if (!Array.isArray(games)) return json({ok:false,error:"The submitted file has an unexpected format."},400,headers);
      for (const game of games) {
        if (!game || typeof game.name !== "string" || !game.name.trim() || typeof game.url !== "string" || !game.url.trim()) {
          return json({ok:false,error:"Every game needs a name and URL."},400,headers);
        }
      }
      const apiUrl = "https://api.github.com/repos/" + REPOSITORY + "/contents/" + path.split("/").map(encodeURIComponent).join("/");
      const githubHeaders = {
        "Authorization":"Bearer " + env.GITHUB_TOKEN,
        "Accept":"application/vnd.github+json",
        "X-GitHub-Api-Version":"2022-11-28",
        "User-Agent":"Vertex3-Game-Publisher"
      };
      try {
        const current = await fetch(apiUrl,{headers:githubHeaders});
        if (!current.ok) throw new Error("Could not read " + path + " from GitHub (HTTP " + current.status + ").");
        const currentFile = await current.json();
        const update = await fetch(apiUrl,{
          method:"PUT",
          headers:{...githubHeaders,"Content-Type":"application/json"},
          body:JSON.stringify({
            message:"Update " + (path === "content.jsonc" ? "public" : "DEV") + " game list from DEV Console",
            content:base64Utf8(content),
            sha:currentFile.sha
          })
        });
        const result = await update.json();
        if (!update.ok) throw new Error(result.message || "GitHub could not save the file (HTTP " + update.status + ").");
        return json({ok:true,path,commit:result.commit?.sha || null,url:result.commit?.html_url || null},200,headers);
      } catch (error) {
        return json({ok:false,error:error.message || "GitHub update failed."},502,headers);
      }
    }
    return json({ok:false,error:"Not found."},404,origin === SITE_ORIGIN ? corsHeaders(origin) : {});
  }
};