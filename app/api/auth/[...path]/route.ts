import { getNeonAuth } from "@/lib/neon/auth";

export const dynamic = "force-dynamic";

/** Proxies Neon Auth API calls (session, sign-in, sign-out) to Neon. */
export async function GET(request: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return getNeonAuth().handler().GET(request, ctx);
}

export async function POST(request: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return getNeonAuth().handler().POST(request, ctx);
}

export async function PUT(request: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return getNeonAuth().handler().PUT(request, ctx);
}

export async function PATCH(request: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return getNeonAuth().handler().PATCH(request, ctx);
}

export async function DELETE(request: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return getNeonAuth().handler().DELETE(request, ctx);
}
