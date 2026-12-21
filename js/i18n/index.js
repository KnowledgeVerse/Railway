import { en } from './en.js';
import { hi } from './hi.js';

const translations = { en, hi };

export function getTranslation(language) {
  return translations[language] ?? translations.en;
}
