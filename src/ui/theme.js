// Carregado no <head> para a janela já abrir no tema certo.
function setTheme(name) {
  document.documentElement.dataset.theme = name;
  try { localStorage.setItem('theme', name); } catch {}
}
try { setTheme(localStorage.getItem('theme') || 'lastdance'); } catch {}
