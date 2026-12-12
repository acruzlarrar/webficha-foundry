/**
 * Perfiles: se entra escribiendo el nombre del personaje. La lista de nombres válidos solo vive
 * en la base de datos (función profile_exists de supabase/schema.sql), no en el código de la web.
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
