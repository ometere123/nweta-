import { createMiddleware } from "hono/factory";
import { importSPKI, jwtVerify } from "jose";
import type { Context } from "./env";

export const auth = createMiddleware<Context>(async (c, next) => {
  const token = c.req.header("Authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token || token.length > 16_000) return c.json({ error: "Authentication required", requestId: c.get("requestId") }, 401);
  if (!c.env.PRIVY_VERIFICATION_KEY || !c.env.PRIVY_APP_ID) return c.json({ error: "Authentication unavailable", requestId: c.get("requestId") }, 503);
  try {
    const key = await importSPKI(c.env.PRIVY_VERIFICATION_KEY.replace(/\\n/g, "\n"), "ES256");
    const { payload } = await jwtVerify(token, key, { issuer: "privy.io", audience: c.env.PRIVY_APP_ID, algorithms: ["ES256"], requiredClaims: ["sub", "exp", "iat"] });
    if (typeof payload.sub !== "string" || payload.sub.length < 2 || payload.sub.length > 200) throw Error("Invalid subject");
    c.set("subject", payload.sub);
  } catch {
    return c.json({ error: "Invalid session", requestId: c.get("requestId") }, 401);
  }
  await next();
});
