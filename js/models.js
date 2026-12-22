// Ponto de entrada dos personagens (js/hero.js) e das armas (js/guns.js).
import { HeroModel } from './hero.js';

// As armas detalhadas ficam em guns.js.
export { buildGun } from './guns.js';

// Personagem: look é a aparência do perfil; style (modo história) é 'swat', 'crim' ou 'civil'.
export const makeCharacter = (color, look = null, style = null) => new HeroModel(color, look, style);
