// Nota de Obsidian de una lectura: fecha, pregunta, tirada y enfoque, tabla Posición | Carta,
// la interpretación con encabezados #### y una línea final "**¿Se cumplió?:** " para rellenar.

const cell = (text) => String(text).replace(/\|/g, '\\|').replace(/\n+/g, ' ');
const cardLabel = ({ card, reversed }) => `${card.nombre}${reversed ? ' (invertida)' : ''}`;

export function isoDate(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Baja todos los encabezados de la interpretación a #### para que encajen dentro de la nota. */
export function demoteHeadings(text) {
  return text.replace(/^#{1,6}\s+/gm, '#### ');
}

/**
 * @param {object} reading { date, question, context, spread, focus, draws, interpretation, outcome }
 */
export function obsidianNote({ date = new Date(), question, context = '', spread, focus, draws, interpretation = '', outcome = '' }) {
  const lines = [
    '# Lectura de la Baraja de Muchas Cosas',
    '',
    `**Fecha:** ${isoDate(date)}`,
    `**Pregunta:** ${question.trim()}`,
  ];
  if (context.trim()) lines.push(`**Contexto:** ${context.trim()}`);
  lines.push(`**Tirada:** ${spread.nombre} · **Enfoque:** ${focus.nombre}`, '', '| Posición | Carta |', '|---|---|');
  spread.positions.forEach((pos, i) => lines.push(`| ${cell(pos.label)} | ${cell(cardLabel(draws[i]))} |`));
  lines.push('');

  if (interpretation.trim()) {
    lines.push(demoteHeadings(interpretation.trim()));
  } else {
    // Sin interpretación: el significado de cada carta según el enfoque.
    spread.positions.forEach((pos, i) => {
      const { card } = draws[i];
      lines.push(`#### ${pos.label}: ${cardLabel(draws[i])}`, card.significados[focus.key], '');
    });
  }

  lines.push('', `**¿Se cumplió?:** ${outcome}`);
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}${outcome ? '' : ' '}\n`;
}
