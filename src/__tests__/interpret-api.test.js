// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { createHandlers, validateReading } from '../../api/interpret.js';
import { interpretAvailable, streamInterpretation } from '../lib/tarot/interpret.js';

const ENV = {
  ANTHROPIC_API_KEY: 'test-key',
  VITE_SUPABASE_URL: 'https://example.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'publishable',
  TAROT_MAX_PER_HOUR: '5',
};

const body = {
  profile: 'seer',
  code: 'moss lantern',
  question: '¿Encontraremos la cripta?',
  context: '',
  spread: 'three',
  focus: 'lugar',
  cards: [
    { id: 'aberracion', reversed: false },
    { id: 'equilibrio', reversed: true },
    { id: 'sol', reversed: false },
  ],
};

const post = (payload) => new Request('http://localhost/api/interpret', { method: 'POST', body: JSON.stringify(payload) });

/** Cliente de Anthropic falso: emite estos trozos de texto y termina con `stop`. */
function fakeAnthropic(chunks, stop = 'end_turn', calls = []) {
  return () => ({
    beta: {
      messages: {
        stream: (params) => {
          calls.push(params);
          return {
            async *[Symbol.asyncIterator]() {
              for (const text of chunks) yield { type: 'content_block_delta', delta: { type: 'text_delta', text } };
            },
            finalMessage: async () => ({ stop_reason: stop }),
          };
        },
      },
    },
  });
}

const supabaseOk = () => vi.fn().mockResolvedValue(new Response('2', { status: 200 }));
const supabaseError = (message) => vi.fn().mockResolvedValue(new Response(JSON.stringify({ message }), { status: 400 }));

async function readAll(res) {
  const text = await res.text();
  return text.trim().split('\n').map((l) => JSON.parse(l));
}

describe('api/interpret', () => {
  it('GET dice si está configurada', async () => {
    expect(await (await createHandlers({ env: ENV }).GET()).json()).toEqual({ configured: true });
    expect(await (await createHandlers({ env: {} }).GET()).json()).toEqual({ configured: false });
  });

  it('sin configurar responde 503 sin llamar a nadie', async () => {
    const fetchImpl = vi.fn();
    const res = await createHandlers({ env: {}, fetchImpl }).POST(post(body));
    expect(res.status).toBe(503);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('valida la tirada antes de nada', () => {
    expect(validateReading({ ...body, question: '' }).error).toBeTruthy();
    expect(validateReading({ ...body, question: 'x'.repeat(2001) }).error).toMatch(/too long/);
    expect(validateReading({ ...body, cards: body.cards.slice(0, 2) }).error).toMatch(/match/);
    expect(validateReading({ ...body, cards: [body.cards[0], body.cards[0], body.cards[2]] }).error).toMatch(/twice/);
    expect(validateReading({ ...body, cards: [{ id: 'nope' }, body.cards[1], body.cards[2]] }).error).toMatch(/Unknown card/);
    expect(validateReading({ ...body, spread: 'ten' }).error).toMatch(/Unknown spread/);
    expect(validateReading(body).reading.draws[1]).toMatchObject({ reversed: true });
  });

  it('comprueba perfil, código y permiso en Supabase ANTES de llamar a Anthropic', async () => {
    const makeClient = vi.fn();
    for (const [message, status] of [
      ['invalid_access', 403],
      ['feature_denied', 403],
      ['rate_limited', 429],
    ]) {
      const fetchImpl = supabaseError(message);
      const res = await createHandlers({ env: ENV, fetchImpl, makeClient }).POST(post(body));
      expect(res.status).toBe(status);
      expect(fetchImpl.mock.calls[0][0]).toBe('https://example.supabase.co/rest/v1/rpc/begin_interpretation');
      expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toEqual({ p_profile: 'seer', p_code: 'moss lantern', p_max_per_hour: 5 });
    }
    expect(makeClient).not.toHaveBeenCalled();
  });

  it('con permiso, construye el prompt en el servidor y lo devuelve en streaming', async () => {
    const calls = [];
    const res = await createHandlers({ env: ENV, fetchImpl: supabaseOk(), makeClient: fakeAnthropic(['## Pasado', ': Aberración\nAlgo raro.'], 'end_turn', calls) }).POST(post(body));
    expect(res.status).toBe(200);
    expect(await readAll(res)).toEqual([
      { t: 'text', v: '## Pasado' },
      { t: 'text', v: ': Aberración\nAlgo raro.' },
      { t: 'done', stop: 'end_turn' },
    ]);
    const params = calls[0];
    expect(params.model).toBe('claude-sonnet-5-5');
    expect(params.max_tokens).toBe(1500);
    expect(params.fallbacks).toBe('default');
    expect(params.betas).toEqual(['server-side-fallback-2026-07-01']);
    expect(params.messages[0].content).toContain('Equilibrio (Balance) — invertida');
    expect(params.messages[0].content).toContain('¿Encontraremos la cripta?');
  });

  it('ANTHROPIC_MODEL cambia el modelo y TAROT_FALLBACKS=off quita el reintento', async () => {
    const calls = [];
    const env = { ...ENV, ANTHROPIC_MODEL: 'claude-opus-5-5', TAROT_FALLBACKS: 'off' };
    await readAll(await createHandlers({ env, fetchImpl: supabaseOk(), makeClient: fakeAnthropic(['ok'], 'end_turn', calls) }).POST(post(body)));
    expect(calls[0].model).toBe('claude-opus-5-5');
    expect(calls[0].fallbacks).toBeUndefined();
  });

  it('un rechazo del modelo llega como error, no como texto a medias', async () => {
    const res = await createHandlers({ env: ENV, fetchImpl: supabaseOk(), makeClient: fakeAnthropic([], 'refusal') }).POST(post(body));
    expect((await readAll(res)).at(-1)).toEqual({ t: 'error', v: 'The oracle stays silent on this question.' });
  });
});

describe('cliente de la interpretación', () => {
  const handlers = createHandlers({ env: ENV, fetchImpl: supabaseOk(), makeClient: fakeAnthropic(['## Síntesis', '\nAl norte.']) });
  const viaHandlers = (url, init = {}) => (init.method === 'POST' ? handlers.POST(new Request(`http://localhost${url}`, init)) : handlers.GET());

  it('sabe si está disponible y lee el streaming entero', async () => {
    expect(await interpretAvailable(viaHandlers)).toBe(true);
    expect(await interpretAvailable(() => Promise.resolve(new Response('<html>', { headers: { 'content-type': 'text/html' } })))).toBe(false);
    const chunks = [];
    const { text, stop } = await streamInterpretation({
      auth: { id: 'seer', code: 'moss lantern' },
      record: { question: body.question, context: '', spread: 'three', focus: 'lugar', cards: body.cards },
      onText: (c) => chunks.push(c),
      fetchImpl: viaHandlers,
    });
    expect(chunks).toEqual(['## Síntesis', '\nAl norte.']);
    expect(text).toBe('## Síntesis\nAl norte.');
    expect(stop).toBe('end_turn');
  });

  it('un 403 por permiso se convierte en el error tipado', async () => {
    const denied = () => Promise.resolve(new Response(JSON.stringify({ code: 'feature_denied', error: 'no' }), { status: 403 }));
    await expect(streamInterpretation({ auth: { id: 'x', code: 'y' }, record: body, fetchImpl: denied })).rejects.toMatchObject({ name: 'FeatureError' });
  });
});
