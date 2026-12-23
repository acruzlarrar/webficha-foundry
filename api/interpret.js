// Función de Vercel: interpreta una tirada de la Baraja de Muchas Cosas con la API de Anthropic.
//
// GET  /api/interpret → { configured } (la web oculta el botón "Interpret" si no está configurada).
// POST /api/interpret → { profile, code, question, context, spread, focus, cards: [{ id, reversed }] }
//      Responde en streaming, una línea JSON por evento: {"t":"text","v":"…"} … {"t":"done","stop":"end_turn"}
//      o {"t":"error","v":"…"}.
//
// Seguridad:
//   · Antes de llamar a Anthropic, Supabase comprueba perfil, código del grupo, permiso 'tarot' y el límite por hora
//     (función begin_interpretation). Si no pasa: 403 (o 429 por el límite).
//   · El prompt lo construye el servidor a partir de las cartas: el cliente solo elige tirada, enfoque y cartas,
//     así que no se puede usar como un chat cualquiera con la clave.
//   · ANTHROPIC_API_KEY es una variable Secret de Vercel, sin prefijo VITE_: nunca llega al navegador ni al repo.
import Anthropic from '@anthropic-ai/sdk';
import { cardById } from '../src/lib/tarot/cards.js';
import { SPREADS, FOCUSES } from '../src/lib/tarot/spreads.js';
import { buildPrompt } from '../src/lib/tarot/prompt.js';

const LIMITS = { question: 2000, context: 4000, body: 20_000 };
const DEFAULT_MODEL = 'claude-sonnet-5-5';

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

function settings(env) {
  return {
    apiKey: env.ANTHROPIC_API_KEY,
    model: env.ANTHROPIC_MODEL || DEFAULT_MODEL,
    maxTokens: Number(env.ANTHROPIC_MAX_TOKENS) || 1500,
    maxPerHour: Number(env.TAROT_MAX_PER_HOUR) || 10,
    // Reintento automático en otro modelo si este rechaza la petición. TAROT_FALLBACKS=off lo desactiva.
    fallbacks: env.TAROT_FALLBACKS !== 'off',
    supabaseUrl: env.SUPABASE_URL || env.VITE_SUPABASE_URL,
    supabaseKey: env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY,
  };
}

const isConfigured = (s) => !!(s.apiKey && s.supabaseUrl && s.supabaseKey);

/** Comprueba y normaliza la tirada. Devuelve { reading } o { error }. */
export function validateReading(body) {
  if (!body || typeof body !== 'object') return { error: 'Invalid request.' };
  const { profile, code, question, context = '', spread: spreadId, focus: focusKey, cards } = body;
  if (typeof profile !== 'string' || !profile || typeof code !== 'string' || !code) return { error: 'Missing profile or party code.' };
  if (typeof question !== 'string' || !question.trim()) return { error: 'Write a question first.' };
  if (question.length > LIMITS.question) return { error: 'The question is too long.' };
  if (typeof context !== 'string' || context.length > LIMITS.context) return { error: 'The context is too long.' };
  const spread = SPREADS.find((s) => s.id === spreadId);
  const focus = FOCUSES.find((f) => f.key === focusKey);
  if (!spread || !focus) return { error: 'Unknown spread or focus.' };
  if (!Array.isArray(cards) || cards.length !== spread.positions.length) return { error: 'The cards do not match the spread.' };
  const draws = cards.map((c) => ({ card: cardById(c?.id), reversed: c?.reversed === true }));
  if (draws.some((d) => !d.card)) return { error: 'Unknown card.' };
  if (new Set(draws.map((d) => d.card.id)).size !== draws.length) return { error: 'A card cannot come out twice.' };
  return { profile, code, reading: { question, context, spread, focus, draws } };
}

/** Pide permiso a Supabase (perfil, código, función 'tarot' y límite por hora). Devuelve null si pasa o una Response de error. */
async function checkAccess(s, fetchImpl, profile, code) {
  let res;
  try {
    res = await fetchImpl(`${s.supabaseUrl}/rest/v1/rpc/begin_interpretation`, {
      method: 'POST',
      headers: { apikey: s.supabaseKey, authorization: `Bearer ${s.supabaseKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_profile: profile, p_code: code, p_max_per_hour: s.maxPerHour }),
    });
  } catch {
    return json(502, { error: "Couldn't reach the database." });
  }
  if (res.ok) return null;
  const message = await res.text().catch(() => '');
  if (/invalid_access/.test(message)) return json(403, { error: 'The party code changed.', code: 'invalid_access' });
  if (/feature_denied/.test(message)) return json(403, { error: 'This profile has no deck.', code: 'feature_denied' });
  if (/rate_limited/.test(message)) return json(429, { error: 'The oracle needs a rest: too many interpretations this hour.', code: 'rate_limited' });
  return json(502, { error: "Couldn't check your access." });
}

function errorText(err) {
  if (err instanceof Anthropic.RateLimitError) return 'The oracle is busy right now. Try again in a minute.';
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) return 'The oracle is not set up correctly (check the API key in Vercel).';
  if (err instanceof Anthropic.APIError) return `The oracle could not answer (${err.status ?? 'error'}).`;
  return 'The connection to the oracle was lost.';
}

/** Fábrica con dependencias inyectables (para los tests). */
export function createHandlers({ env = process.env, fetchImpl = fetch, makeClient = (apiKey) => new Anthropic({ apiKey }) } = {}) {
  return {
    async GET() {
      return json(200, { configured: isConfigured(settings(env)) });
    },

    async POST(request) {
      const s = settings(env);
      if (!isConfigured(s)) return json(503, { error: 'Interpretation is not configured.' });

      const raw = await request.text();
      if (raw.length > LIMITS.body) return json(413, { error: 'The reading is too long.' });
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return json(400, { error: 'Invalid request.' });
      }
      const checked = validateReading(body);
      if (checked.error) return json(400, { error: checked.error });

      // Antes de gastar nada en Anthropic.
      const denied = await checkAccess(s, fetchImpl, checked.profile, checked.code);
      if (denied) return denied;

      const prompt = buildPrompt(checked.reading);
      const client = makeClient(s.apiKey);
      const encoder = new TextEncoder();

      const stream = new ReadableStream({
        async start(controller) {
          const send = (event) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
          try {
            const params = {
              model: s.model,
              max_tokens: s.maxTokens,
              output_config: { effort: 'low' },
              messages: [{ role: 'user', content: prompt }],
            };
            if (s.fallbacks) Object.assign(params, { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
            const messageStream = client.beta.messages.stream(params, { signal: request.signal });
            for await (const event of messageStream) {
              if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') send({ t: 'text', v: event.delta.text });
            }
            const final = await messageStream.finalMessage();
            if (final.stop_reason === 'refusal') send({ t: 'error', v: 'The oracle stays silent on this question.' });
            else send({ t: 'done', stop: final.stop_reason });
          } catch (err) {
            send({ t: 'error', v: errorText(err) });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        status: 200,
        headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' },
      });
    },
  };
}

const handlers = createHandlers();
export const GET = (request) => handlers.GET(request);
export const POST = (request) => handlers.POST(request);
