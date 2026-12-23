// Tiradas y enfoques de la Baraja de Muchas Cosas.
// Para añadir una tirada basta con un objeto más en SPREADS: id, nombres, descripción y posiciones.
// `name`/`hint` son textos de interfaz (en inglés); `nombre`/`descripcion`/`label` son contenido de la lectura (en español).

export const SPREADS = [
  {
    id: 'one',
    name: 'One card',
    nombre: 'Una carta',
    descripcion: 'Una pregunta resuelta rápidamente con una sola carta.',
    positions: [{ key: 'unica', label: 'La Respuesta', hint: 'The answer' }],
  },
  {
    id: 'three',
    name: 'Three cards',
    nombre: 'Tres cartas',
    descripcion:
      'Las tres cartas cuentan una historia: la primera representa el pasado o el origen del asunto, la segunda la situación actual, y la tercera el futuro o desenlace probable.',
    positions: [
      { key: 'pasado', label: 'Pasado', hint: 'Past' },
      { key: 'situacion', label: 'Situación', hint: 'Present' },
      { key: 'futuro', label: 'Futuro', hint: 'Future' },
    ],
  },
  {
    id: 'five',
    name: 'Five cards',
    nombre: 'Cinco cartas',
    descripcion:
      'Cinco cartas tejen una lectura extensa: 1) La Misión (carta central) es la situación actual o la aventura en sí. 2) Aquello Oculto (izquierda) son elementos del pasado, el subconsciente, enemigos u olvidos que abruman al interrogador. 3) Aquello Necesario (derecha) son las herramientas, aliados o conocimientos necesarios para el éxito. 4) El Reto (abajo) es el principal obstáculo que probablemente impida el éxito. 5) El Resultado (inferior) es el culmen de la aventura y sus consecuencias.',
    positions: [
      { key: 'mision', label: 'La Misión', hint: 'The mission' },
      { key: 'oculto', label: 'Aquello Oculto', hint: 'What is hidden' },
      { key: 'necesario', label: 'Aquello Necesario', hint: 'What is needed' },
      { key: 'reto', label: 'El Reto', hint: 'The challenge' },
      { key: 'resultado', label: 'El Resultado', hint: 'The outcome' },
    ],
  },
];

// `key` coincide con las claves de `significados` de cada carta.
export const FOCUSES = [
  { key: 'situacion', name: 'A situation', nombre: 'Una situación', etiqueta: 'una Situación' },
  { key: 'persona', name: 'A person', nombre: 'Una persona', etiqueta: 'una Persona' },
  { key: 'criatura', name: 'Creature or trap', nombre: 'Criatura o trampa', etiqueta: 'una Criatura o Trampa' },
  { key: 'lugar', name: 'A place', nombre: 'Un lugar', etiqueta: 'un Lugar' },
  { key: 'tesoro', name: 'Treasure or item', nombre: 'Tesoro u objeto', etiqueta: 'un Tesoro u Objeto' },
];

export const spreadById = (id) => SPREADS.find((s) => s.id === id) ?? SPREADS[0];
export const focusByKey = (key) => FOCUSES.find((f) => f.key === key) ?? FOCUSES[0];
