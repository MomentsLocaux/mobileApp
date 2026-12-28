import { serveImage } from './handler.ts';

Deno.test('gate reads only approved images and fails closed', async () => {
  const base = 'https://qa.invalid';
  const path = crypto.randomUUID() + '/poster-' + crypto.randomUUID() + '.jpg';
  for (const [value, decision, status, calls] of [
    ['../avatar', true, 404, 0], [path, false, 404, 1], [path, 'true', 404, 1], [path, true, 200, 2],
  ] as const) {
    let count = 0;
    const url = base + '/functions/v1/review-media?path=' + value;
    const response = await serveImage(new Request(url), base, 'fixture', async (input, init) => {
      count++;
      if (count === 1) {
        if (JSON.parse(String(init?.body)).canonical_url !== url) throw Error();
        return Response.json(decision);
      }
      if (!String(input).endsWith('/authenticated/event-review/' + path)) throw Error();
      return new Response('fixture', { headers: { 'Content-Type': 'image/jpeg' } });
    });
    if (response.status !== status || calls !== count || !response.headers.get('cache-control')?.includes('no-store')) throw Error(value);
  }
});
