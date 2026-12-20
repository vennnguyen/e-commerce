import { getPublicApiV1Base } from "@/lib/api/api-url";
import { auth } from "@/lib/auth/auth";
import { tagsForWrite } from "@/lib/cache/tags";
import { revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

const FORWARDED_HEADERS = [
  "content-type",
  "accept",
  "accept-language",
  // The visitor's address, set by nginx: the backend's rate limit counts per
  // address, and without it every visitor would share this server's.
  "x-forwarded-for",
];

async function getSessionToken(): Promise<string> {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    return session?.session?.token ?? "";
  } catch {
    return "";
  }
}

function buildNestUrl(path: string[], request: NextRequest): URL {
  const base = getPublicApiV1Base();
  const nestPath = path.join("/");
  const url = new URL(`${base}/${nestPath}`);

  // append, not set: repeated keys (?a=1&a=2) must all reach the backend.
  request.nextUrl.searchParams.forEach((value, key) => {
    url.searchParams.append(key, value);
  });

  return url;
}

async function proxyToNest(request: NextRequest, path: string[]) {
  const sessionToken = await getSessionToken();
  const nestUrl = buildNestUrl(path, request);

  const proxyHeaders: Record<string, string> = {};
  FORWARDED_HEADERS.forEach((header) => {
    const value = request.headers.get(header);
    if (value) proxyHeaders[header] = value;
  });

  if (sessionToken) {
    proxyHeaders.Authorization = `Bearer ${sessionToken}`;
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  // Raw bytes: decoding as text would corrupt multipart uploads (images).
  const body = hasBody ? await request.arrayBuffer() : undefined;

  const nestResponse = await fetch(nestUrl.toString(), {
    method: request.method,
    headers: proxyHeaders,
    body,
  });

  // Server components cache public catalog/coupon data; a write that went
  // through makes it stale (served once more while it refetches).
  if (hasBody && nestResponse.ok) {
    for (const tag of tagsForWrite(path)) revalidateTag(tag, "max");
  }

  // 204/304 may not carry a body; Response throws if given one, even "".
  const responseBody =
    nestResponse.status === 204 || nestResponse.status === 304
      ? null
      : await nestResponse.arrayBuffer();
  return new NextResponse(responseBody, {
    status: nestResponse.status,
    headers: {
      "content-type":
        nestResponse.headers.get("content-type") ?? "application/json",
    },
  });
}

type RouteParams = { params: Promise<{ path: string[] }> };

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { path } = await params;
  return proxyToNest(request, path);
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const { path } = await params;
  return proxyToNest(request, path);
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  const { path } = await params;
  return proxyToNest(request, path);
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const { path } = await params;
  return proxyToNest(request, path);
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const { path } = await params;
  return proxyToNest(request, path);
}
