/**
 * Pirámide olfativa: rubros que la muestran en la ficha y las tres notas que se cargan desde el panel.
 * Las notas se guardan dentro de `specifications` del producto, con estas claves.
 */
export const FRAGRANCE_CATEGORIES = ['perfumes', 'desodorantes', 'combos'];

export const NOTE_FIELDS = [
  { key: 'top', spec: 'Notas de salida', label: 'Salida', hint: 'Lo que se siente al aplicarlo.', placeholder: 'Ej.: Pomelo y canela' },
  { key: 'heart', spec: 'Notas de corazón', label: 'Corazón', hint: 'El carácter de la fragancia.', placeholder: 'Ej.: Menta y rosa' },
  { key: 'base', spec: 'Notas de fondo', label: 'Fondo', hint: 'Lo que queda al final del día.', placeholder: 'Ej.: Maderas, ámbar y cuero' },
] as const;

export type NoteKey = (typeof NOTE_FIELDS)[number]['key'];
export type FragranceNotes = Record<NoteKey, string>;

export const NOTE_MAX_LENGTH = 200;

export function isFragranceCategory(category: string): boolean {
  return FRAGRANCE_CATEGORIES.includes(category);
}
