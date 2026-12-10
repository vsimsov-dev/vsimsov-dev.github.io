// Supabase Edge Function: claude-proxy
// 승인된 로그인 사용자의 요청을 받아 서버에 저장된 ANTHROPIC_API_KEY 로 Claude 를 호출한다.
// (Supabase 대시보드 > Edge Functions 에 배포됨. 이 파일은 사본이며 앱에서 로드하지 않는다.)
// 설정: Verify JWT 끔(코드에서 직접 검증), 비밀 값 ANTHROPIC_API_KEY 필요.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ALLOWED_ORIGINS = ['https://vsimsov-dev.github.io'];
const MODELS = ['claude-haiku-5-5', 'claude-sonnet-5-5'];

function corsHeaders(origin: string) {
  const o = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': o,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

Deno.serve(async (req: Request) => {
  const h = corsHeaders(req.headers.get('origin') || '');
  if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
  const json = (o: unknown, status = 200) =>
    new Response(JSON.stringify(o), { status, headers: { ...h, 'content-type': 'application/json' } });
  try {
    const auth = req.headers.get('authorization') || '';
    const pub = req.headers.get('apikey') || '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, pub, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await sb.auth.getUser(auth.replace(/^Bearer /i, ''));
    if (!user) return json({ error: { message: '로그인이 필요해요.' } }, 401);
    const { data: p } = await sb.from('profiles').select('approved').eq('id', user.id).maybeSingle();
    if (!p || !p.approved) return json({ error: { message: '승인된 사용자만 사용할 수 있어요.' } }, 403);
    const key = Deno.env.get('ANTHROPIC_API_KEY');
    if (!key) return json({ error: { message: '서버에 API 키가 설정되지 않았어요.' } }, 500);
    const b = await req.json();
    if (!Array.isArray(b.messages) || b.messages.length === 0 || b.messages.length > 80) return json({ error: { message: '잘못된 요청이에요.' } }, 400);
    const body: Record<string, unknown> = {
      model: MODELS.includes(b.model) ? b.model : MODELS[0],
      max_tokens: Math.min(Number(b.max_tokens) || 1000, 2500),
      messages: b.messages,
    };
    if (b.system) body.system = String(b.system).slice(0, 8000);
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(body),
    });
    return new Response(await r.text(), { status: r.status, headers: { ...h, 'content-type': 'application/json' } });
  } catch (e) {
    return json({ error: { message: String((e as Error).message || e) } }, 500);
  }
});
