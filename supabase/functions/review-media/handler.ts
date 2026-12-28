// Anonymous image endpoint. Only an explicit, still active approval permits a read.
const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const allowed = new RegExp('^' + uuid + '/(?:poster|contrib)-' + uuid + '[.]jpg$');

export async function serveImage(req: Request, base: string, key: string, request = fetch) {
  const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
  const denied = () => new Response(null, { status: 404, headers });
  const path = new URL(req.url).searchParams.get('path');
  if (req.method !== 'GET' || !path || !allowed.test(path) || !key) return denied();
  const auth = { apikey: key, Authorization: 'Bearer ' + key };
  try {
    const permission = await request(base + '/rest/v1/rpc/review_media_visible', {
      method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ object_path: path, canonical_url: base + '/functions/v1/review-media?path=' + path }),
    });
    if (!permission.ok || await permission.json() !== true) return denied();
    const file = await request(base + '/storage/v1/object/authenticated/event-review/' + path,
      { headers: auth, redirect: 'error' });
    if (!file.ok || file.headers.get('content-type') !== 'image/jpeg') return denied();
    return new Response(file.body, { headers: { ...headers, 'Content-Type': 'image/jpeg' } });
  } catch {
    return denied();
  }
}
