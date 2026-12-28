import { serveImage } from './handler.ts';

Deno.serve(req => serveImage(req, Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!));
