// The languages a player can answer in, chosen on the join page. The words themselves are in games/draw-words.js, in this order after English.
export const LANGS = [['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['pt', 'Português'], ['pl', 'Polski'], ['ru', 'Русский'], ['zh', '中文'], ['ja', '日本語'], ['ko', '한국어']];
export const isLang = c => LANGS.some(l => l[0] === c);
// the phone's own language if it is one of these
export const phoneLang = () => (navigator.languages || [navigator.language]).map(l => String(l).slice(0, 2).toLowerCase()).find(isLang) || 'en';
