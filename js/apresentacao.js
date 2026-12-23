// Tela de abertura: logo do jogo e desenvolvedor. Ao continuar, chama `done`.
export function showIntro(done) {
  const box = document.getElementById('intro'), menus = document.getElementById('menus');
  if (!box) { done(); return; }
  const ok = document.getElementById('intro-ok');
  box.classList.remove('hidden');
  menus.inert = true; // teclado e leitor de tela ficam na abertura
  ok.focus({ preventScroll: true });
  ok.addEventListener('click', () => {
    box.classList.add('hidden');
    menus.inert = false;
    done();
  }, { once: true });
}
