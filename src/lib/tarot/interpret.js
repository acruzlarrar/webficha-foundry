// Cliente de la función de Vercel api/interpret.js (opción B). Sin cartas importadas: va en el bundle principal.
import { AccessError, FeatureError } from '../app/cloud.js';

/** ¿Está configurada la interpretación en el servidor? En local sin `vercel dev`, la ruta no existe y devuelve false. */
export async function interpretAvailable(fetchImpl = fetch) {
  try {
    const res = await fetchImpl('/api/interpret', { headers: { accept: 'application/json' } });
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('application/json')) return false;
    return !!(await res.json()).configured;
  } catch {
    return false;
  }
}

/**
 * Pide la interpretación y va llamando a `onText(trozo)` según llega.
 * Devuelve { text, stop }. Lanza AccessError / FeatureError / Error con un mensaje para la interfaz.
 */
export async function streamInterpretation({ auth, record, onText = () => {}, signal, fetchImpl = fetch }) {
  const res = await fetchImpl('/api/interpret', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      profile: auth.id,
      code: auth.code,
      question: record.question,
      context: record.context,
      spread: record.spread,
      focus: record.focus,
      cards: record.cards,
    }),
    signal,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (body.code === 'invalid_access') throw new AccessError();
    if (body.code === 'feature_denied') throw new FeatureError();
    throw new Error(body.error || `The oracle could not answer (${res.status}).`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  let stop = null;
  const handle = (line) => {
    if (!line.trim()) return;
    const event = JSON.parse(line);
    if (event.t === 'text') {
      text += event.v;
      onText(event.v);
    } else if (event.t === 'error') {
      throw new Error(event.v);
    } else if (event.t === 'done') {
      stop = event.stop;
    }
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    lines.forEach(handle);
  }
  handle(buffer);
  if (stop === 'max_tokens') text += '\n\n_(The oracle was cut short.)_';
  return { text, stop };
}
