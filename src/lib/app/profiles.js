/**
 * Perfiles: se entra con el nombre del personaje y el código del grupo. Los perfiles válidos y el código
 * (hasheado) solo viven en la base de datos (esquema private), nunca en el código de la web ni en el repo.
 */
export function profileId(input) {
  return String(input ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function displayName(id) {
  if (!id) return '';
  if (id === 'dm') return 'DM';
  return id.charAt(0).toUpperCase() + id.slice(1);
}
