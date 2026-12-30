// Carregado no <head> para a janela já abrir no tema certo.
// As variáveis de cor de cada tema saem de temas.js.
document.head.append(Object.assign(document.createElement('style'), { textContent: Object.values(TEMAS).map(({ id, ui: { scheme, ...cores } }) =>
  `${id === 'lastdance' ? ':root,' : ''}[data-theme=${id}]{color-scheme:${scheme};${Object.entries(cores).map(([k, v]) => `--${k}:${v}`).join(';')}}`).join('') }));
function setTheme(name) {
  document.documentElement.dataset.theme = name;
  try { localStorage.setItem('theme', name); } catch {}
}
try { setTheme(localStorage.getItem('theme') || 'lastdance'); } catch {}
