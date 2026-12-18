import NextAuth from "next-auth";
import type { NextRequest } from "next/server";
import { authOptions } from "@/lib/auth.config";

const nextAuth = NextAuth(authOptions);

// NextAuth always issues a persistent session cookie (Expires = maxAge). When
// "Remember this device" is unchecked (rh-remember=0, set by LoginForm), drop
// Expires/Max-Age so the cookie lasts only until the browser closes.
// Deletion cookies (empty value, e.g. sign-out) are left alone.
async function handler(
  req: NextRequest,
  ctx: { params: Promise<{ nextauth: string[] }> },
) {
  const res: Response = await nextAuth(req, ctx);
  if (req.cookies.get("rh-remember")?.value !== "0") return res;

  const headers = new Headers(res.headers);
  const cookies = res.headers.getSetCookie();
  headers.delete("set-cookie");
  for (const c of cookies) {
    const isSession = /^(__Secure-)?next-auth\.session-token(\.\d+)?=[^;]+/.test(c);
    headers.append(
      "set-cookie",
      isSession ? c.replace(/;\s*(expires|max-age)=[^;]*/gi, "") : c,
    );
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

export { handler as GET, handler as POST };
