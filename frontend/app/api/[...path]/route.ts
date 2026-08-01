const HOP_BY_HOP_HEADERS = [
  "connection",
  "content-encoding",
  "content-length",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
];

const PRIVATE_RESPONSE_HEADERS = [
  "access-control-allow-credentials",
  "access-control-allow-headers",
  "access-control-allow-methods",
  "access-control-allow-origin",
  "access-control-expose-headers",
  "access-control-max-age",
  "server",
  "via",
  "x-hikari-trace",
  "x-powered-by",
  "x-railway-edge",
  "x-railway-request-id",
];

type ProxyContext = {
  params: Promise<{ path: string[] }>;
};

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function upstreamBase(): string {
  return (process.env.API_INTERNAL_URL || "http://localhost:8000").replace(/\/+$/, "");
}

function safeError(status: number): string {
  if (status === 401 || status === 403) return "Permission denied.";
  if (status === 404) return "The requested record was not found.";
  if (status === 429) return "The service is busy. Please try again shortly.";
  if (status >= 500) return "The data service is temporarily unavailable.";
  return "The request could not be completed.";
}

async function proxy(request: Request, context: ProxyContext): Promise<Response> {
  const { path } = await context.params;
  const incoming = new URL(request.url);
  const encodedPath = path.map(encodeURIComponent).join("/");
  const upstream = new URL(`/api/${encodedPath}${incoming.search}`, upstreamBase());

  const requestHeaders = new Headers(request.headers);
  for (const header of HOP_BY_HOP_HEADERS) requestHeaders.delete(header);
  requestHeaders.delete("cookie");
  requestHeaders.delete("host");

  let response: Response;
  try {
    response = await fetch(upstream, {
      method: request.method,
      headers: requestHeaders,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer(),
      cache: "no-store",
      redirect: "follow",
    });
  } catch {
    return Response.json({ error: "The data service is temporarily unavailable." }, { status: 502 });
  }

  // Do not relay backend diagnostics to a public client. The browser only gets
  // a stable message and status; detailed failures stay in server logs.
  if (!response.ok) {
    return Response.json({ error: safeError(response.status) }, { status: response.status });
  }

  const responseHeaders = new Headers(response.headers);
  for (const header of HOP_BY_HOP_HEADERS) responseHeaders.delete(header);
  for (const header of PRIVATE_RESPONSE_HEADERS) responseHeaders.delete(header);

  return new Response(response.body, {
    status: response.status,
    headers: responseHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const HEAD = proxy;
export const OPTIONS = proxy;
