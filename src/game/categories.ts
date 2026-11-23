import catalog from '../data/words.json';

export type WordEntry = { word: string; hint: string };
export type Category = { id: string; name: string; words: WordEntry[] };
export const MAX_PACKAGE_NAME = 60;
export const MAX_WORD = 80;
export const MAX_HINT = 120;
export const FAMILY_PACKAGE_ID = 'familiar';

export const CATEGORIES: readonly Category[] = catalog.filter(({ words }) => words.length > 0);

/**
 * Combines built-in and custom word packages.
 * @param customPackages The user's saved packages.
 * @returns All packages available for selection and draws.
 */
export function getPackages(customPackages: readonly Category[]): Category[] {
   return [...CATEGORIES, ...customPackages];
}

/**
 * Keeps the family package exclusive and removes repeated identifiers.
 * @param ids The requested package selection.
 * @returns The family package alone or the distinct regular package IDs.
 */
export function normalizePackageSelection(ids: readonly string[]): string[] {
   return ids.includes(FAMILY_PACKAGE_ID) ? [FAMILY_PACKAGE_ID] : [...new Set(ids)];
}

/**
 * Toggles a package while keeping the family option exclusive.
 * @param selected The currently selected packages.
 * @param id The package being toggled.
 * @returns The next valid selection.
 */
export function togglePackageSelection(selected: readonly string[], id: string): string[] {
   if (selected.includes(id)) return selected.filter((candidate) => candidate !== id);
   if (id === FAMILY_PACKAGE_ID) return [id];
   return [...selected.filter((candidate) => candidate !== FAMILY_PACKAGE_ID), id];
}
/**
 * Validates a word and hint against entries already in a package.
 * @param entry The word and associated hint to validate.
 * @param existing The other entries in the package.
 * @returns The first entry problem, or null for a valid pair.
 */
export function wordProblem(entry: WordEntry, existing: readonly WordEntry[]): string | null {
   if (!entry.word.trim() || !entry.hint.trim()) return 'Completa la palabra y su pista.';
   if (entry.word.trim().length > MAX_WORD || entry.hint.trim().length > MAX_HINT)
      return 'La palabra o la pista es demasiado larga.';
   if (
      existing.some(
         ({ word }) =>
            word.trim().toLocaleLowerCase('es') === entry.word.trim().toLocaleLowerCase('es')
      )
   )
      return 'Esta palabra ya está en el paquete.';
   return null;
}

/**
 * Parses one comma-separated word and hint per line.
 * @param text The pasted word list.
 * @param existing The entries already in the package.
 * @returns All validated pairs, or the first problem with its line number.
 */
export function parseWordList(
   text: string,
   existing: readonly WordEntry[]
): { words: WordEntry[]; error: null } | { words: null; error: string } {
   const words: WordEntry[] = [];
   const lines = text.split(/\r?\n/);
   for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index].trim();
      if (!line) continue;
      const parts = line.split(',');
      if (parts.length !== 2)
         return { words: null, error: `Línea ${index + 1}: usa el formato palabra, pista.` };
      const entry = { word: parts[0].trim(), hint: parts[1].trim() };
      const problem = wordProblem(entry, [...existing, ...words]);
      if (problem) return { words: null, error: `Línea ${index + 1}: ${problem}` };
      words.push(entry);
   }
   return words.length > 0
      ? { words, error: null }
      : { words: null, error: 'Pega al menos una palabra con su pista.' };
}

/**
 * Validates a package before it is saved or restored.
 * @param pack The package with its words and hints.
 * @param existing The packages whose names and identifiers are reserved.
 * @returns The first validation problem, or null for a valid package.
 */
export function packageProblem(pack: Category, existing: readonly Category[]): string | null {
   if (!pack.id.startsWith('custom-') || existing.some(({ id }) => id === pack.id))
      return 'El paquete ya existe.';
   if (!pack.name.trim()) return 'Escribe el nombre del paquete.';
   if (pack.name.trim().length > MAX_PACKAGE_NAME)
      return `Acorta el nombre a ${MAX_PACKAGE_NAME} caracteres.`;
   if (
      existing.some(
         ({ name }) =>
            name.trim().toLocaleLowerCase('es') === pack.name.trim().toLocaleLowerCase('es')
      )
   )
      return 'Ya existe un paquete con ese nombre.';
   if (pack.words.length === 0) return 'Agrega al menos una palabra y su pista.';
   for (let index = 0; index < pack.words.length; index += 1) {
      const problem = wordProblem(pack.words[index], pack.words.slice(0, index));
      if (problem) return problem;
   }
   return null;
}
