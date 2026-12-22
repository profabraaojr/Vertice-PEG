// Aviso de faixa etária ao abrir o jogo: informa e segue adiante, não bloqueia ninguém.
// Aparece uma vez por visita (recarregar a página não repete).
const KEY = 'vertice-aviso-18';

export function showAgeNotice() {
  const box = document.getElementById('age-notice'), menus = document.getElementById('menus');
  if (!box) return;
  try { if (sessionStorage.getItem(KEY)) return; } catch (e) { /* sem armazenamento: mostra sempre */ }
  const ok = document.getElementById('age-ok');
  box.classList.remove('hidden');
  menus.inert = true; // teclado e leitor de tela ficam no aviso
  ok.focus({ preventScroll: true });
  ok.addEventListener('click', () => {
    box.classList.add('hidden');
    menus.inert = false;
    try { sessionStorage.setItem(KEY, '1'); } catch (e) { /* idem */ }
  }, { once: true });
}
