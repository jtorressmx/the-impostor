import catalog from '../data/words.json';

export type WordEntry = { word: string; hint: string };
export type Category = { id: string; name: string; icon?: string; words: WordEntry[] };

export const CATEGORIES: readonly Category[] = catalog.filter(({ words }) => words.length > 0);
