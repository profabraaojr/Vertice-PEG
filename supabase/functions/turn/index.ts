// Entrega ao jogo credenciais temporárias do servidor de retransmissão (TURN) da Cloudflare.
// A chave fica só nos segredos do Supabase (CF_TURN_KEY_ID e CF_TURN_API_TOKEN), nunca no jogo.
// O filtro de origem afasta uso casual por outras páginas; não impede quem forjar o cabeçalho,
// por isso a credencial vale poucas horas.
const ORIGINS = ['https://profabraaojr.github.io'];
const TTL = 4 * 60 * 60;
// chave pública (publishable) do projeto, a mesma que já está em js/ranking.js
const PUBLIC_KEY = 'sb_publishable_7mCiRxHz3X98K-w3TEFxiA_tjRMNWl-';

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin') ?? '';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
    'Access-Control-Allow-Headers': 'apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST' || !ORIGINS.includes(origin)) return reply(403, { error: 'origem não autorizada' });

  if (req.headers.get('apikey') !== PUBLIC_KEY) return reply(401, { error: 'chave ausente ou inválida' });

  const id = Deno.env.get('CF_TURN_KEY_ID'), token = Deno.env.get('CF_TURN_API_TOKEN');
  if (!id || !token) return reply(503, { error: 'retransmissão não configurada' });

  const res = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ttl: TTL }),
  });
  if (!res.ok) {
    console.error('Cloudflare recusou o pedido', res.status);
    return reply(502, { error: 'servidor de retransmissão indisponível' });
  }
  const data = await res.json();
  return reply(200, { iceServers: data.iceServers });
});
