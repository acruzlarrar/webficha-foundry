// Prompt del oráculo: el de reference/DeckOfManyThingsReader.jsx (buildPrompt), ampliado con contexto,
// cartas invertidas y los encabezados que espera la web ("## [posición]: [carta]" y "## Síntesis").

const REVERSED_NOTE = 'INVERTIDA: léela en sentido contrario o como un significado bloqueado, retrasado o en exceso.';

/**
 * @param {object} reading
 * @param {string} reading.question
 * @param {string} [reading.context]
 * @param {object} reading.spread  objeto de SPREADS
 * @param {object} reading.focus   objeto de FOCUSES
 * @param {{card: object, reversed: boolean}[]} reading.draws  una por posición, en orden
 */
export function buildPrompt({ question, context = '', spread, focus, draws }) {
  const cartasTexto = spread.positions
    .map((pos, i) => {
      const { card, reversed } = draws[i];
      const lines = [
        `### Posición: "${pos.label}"`,
        `Carta: ${card.nombre} (${card.nombreIngles})${reversed ? ' — invertida' : ''}`,
        `Imagen/escena: ${card.imagen}`,
        `Significado en esta categoría (${focus.etiqueta}): ${card.significados[focus.key]}`,
      ];
      if (reversed) lines.push(`Orientación: ${REVERSED_NOTE}`);
      return lines.join('\n');
    })
    .join('\n\n');

  const contexto = context.trim() ? `\nCONTEXTO ADICIONAL DEL CONSULTANTE:\n"${context.trim()}"\n` : '';
  const hasReversed = draws.some((d) => d.reversed);
  const firstHeading = `## ${spread.positions[0].label}: ${draws[0].card.nombre}`;

  return `Eres un oráculo experto en la Baraja de Muchas Cosas de Dungeons & Dragons, interpretando una tirada de tarot temática para un Dungeon Master o jugador.

PREGUNTA DEL CONSULTANTE:
"${question.trim()}"
${contexto}
ENFOQUE DE LA TIRADA: El consultante quiere saber sobre ${focus.etiqueta}.

TIPO DE TIRADA: ${spread.positions.length} carta(s) — ${spread.descripcion}

CARTAS QUE SALIERON, EN ORDEN DE POSICIÓN:

${cartasTexto}

INSTRUCCIONES:
- Interpreta cada carta en su posición, conectando su significado directamente con la pregunta del consultante.${
    hasReversed ? '\n- Las cartas marcadas como invertidas se leen en sentido contrario o como un significado bloqueado; tenlo en cuenta en su interpretación.' : ''
  }
- Si hay más de una carta, explica también cómo se relacionan entre sí y qué historia cuentan en conjunto.
- Termina con una síntesis breve y clara que responda directamente a la pregunta planteada, en el tono de un oráculo enigmático pero útil — evocador, pero sin dar rodeos vacíos.
- Responde en español, con un encabezado "## [posición]: [carta]" por cada carta interpretada (por ejemplo "${firstHeading}") y un encabezado final "## Síntesis".
- No incluyas nada antes del primer encabezado ni texto de relleno introductorio.`;
}
