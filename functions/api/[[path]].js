/**
 * Cloudflare Pages Function: forwards every /api/* request to the backend, so the
 * browser only ever talks to this site. The session cookie stays first-party and
 * sign-in works in every browser, including Safari and iOS.
 *
 * Set API_PROXY_TARGET in the Pages project (Settings > Variables), e.g.
 * https://smabackend.example.com. It is read at run time, so the backend URL is
 * neither in the repo nor in the browser bundle.
 *
 * @param {{ request: Request, env: { API_PROXY_TARGET?: string } }} context
 */
export async function onRequest({ request, env }) {
  const target = env.API_PROXY_TARGET
  if (!target) {
    return Response.json(
      { error: { code: 'PROXY_NOT_CONFIGURED', message: 'API_PROXY_TARGET is not set.' } },
      { status: 500 },
    )
  }

  const incoming = new URL(request.url)
  const upstream = new URL(incoming.pathname + incoming.search, target)

  const headers = new Headers(request.headers)
  headers.delete('host')
  // Pass the visitor's IP on, so the backend logs it instead of Cloudflare's.
  const visitorIp = request.headers.get('cf-connecting-ip')
  if (visitorIp) headers.set('x-forwarded-for', visitorIp)

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  const response = await fetch(upstream, {
    method: request.method,
    headers,
    // Buffered rather than streamed: bodies are small (photos are capped at 6 MB)
    // and this avoids runtime differences in streaming request bodies.
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: 'manual',
  })

  // Returned as-is, including Set-Cookie, which the browser stores for this site.
  return new Response(response.body, response)
}
