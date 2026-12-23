# VÉRTICE — FPS tático em HTML5

Jogo de tiro em primeira pessoa com rodadas, bots, cinco categorias de armas e um mapa 3D original (*Distrito Ferrugem*). Foi escrito em HTML, CSS e JavaScript, com renderização WebGL via Three.js. Texturas e sons são gerados por código: o projeto não depende de imagens nem de arquivos de áudio externos e funciona sem internet. Só as fontes vêm do Google Fonts; se elas não carregarem, o navegador usa fontes do sistema.

**Indicado para maiores de 18 anos:** violência com armas de fogo, mortes e sangue. É uma indicação do autor, não uma classificação oficial. O jogo mostra o aviso ao abrir (`js/idade.js`) e não impede ninguém de jogar.

## Jogar online

O jogo está publicado no GitHub Pages: **https://profabraaojr.github.io/Vertice-em-360/**

Nesse endereço tudo funciona, inclusive o modo cooperativo. Não é preciso instalar nada: basta abrir o link no Chrome, Edge ou Firefox de um computador com teclado e mouse.

### Celular e tablet

No celular, o jogo detecta a tela de toque e mostra controles na tela. No layout padrão (Clássico, destro):

- **polegar esquerdo:** joystick que aparece onde você toca. Empurrado até a borda para a frente, corre;
- **arrastar em área livre:** mira (também funciona arrastando sobre o botão FOGO);
- **botões à direita:** fogo, mira de precisão (luneta ou golpe pesado, conforme a arma), pular, agachar, recarregar e trocar arma. Há um segundo botão de fogo à esquerda;
- **botões no topo:** chat (multijogador), visão noturna (mapa noturno), armas, placar, tela cheia e pausa.

Ao tocar em Jogar, o jogo entra em tela cheia. Na primeira abertura no celular, a qualidade gráfica começa em Média para manter a fluidez; a sensibilidade da mira por arraste fica em Configurações → Controles.

#### Modo de controle

Em **Configurações → Controles → Modo de controle** há três opções:

- **Automático** (padrão): celulares e tablets (inclusive o iPad) abrem com controles na tela; computadores (Windows, Linux, macOS, ChromeOS) abrem no modo de teclado e mouse, mesmo quando têm tela sensível ao toque. Depois, o próprio uso corrige a escolha: um toque na tela liga os controles de toque, e mover o mouse ou apertar W, A, S ou D volta ao teclado e mouse. Com o mouse capturado na partida, um toque acidental na tela do notebook não troca os controles; ao voltar para o mouse no meio da partida, o jogo pausa para que um clique em Continuar capture o mouse de novo;
- **Controles de toque**: sempre mostra os controles na tela, sem capturar o mouse;
- **Modo PC**: sempre usa teclado e mouse, sem controles na tela (útil também em tablets com teclado e mouse).

A troca vale na hora, inclusive com a partida pausada, e fica salva no aparelho.

#### Personalizar controles

Em **Configurações → Controles → Personalizar controles** há um editor com uma simulação do celular:

- **arrastar** qualquer botão para outra posição e usar a alça verde para redimensioná-lo. Cada orientação (horizontal e vertical) guarda posições próprias;
- **por botão:** função, tamanho, opacidade, formato (circular, quadrado, arredondado, hexagonal), visibilidade e, no joystick e no FOGO, sensibilidade. Também é possível adicionar ou remover botões (por exemplo, botões diretos de arma principal, secundária e espada);
- **ajustes gerais:** escala de todos os botões, espaçamento, opacidade geral, tipo de movimento (joystick dinâmico, fixo ou botões direcionais) e orientação da partida (livre, só horizontal ou só vertical);
- **layouts prontos:** Clássico, Compacto e Ergonômico, cada um para destro, canhoto ou simétrico. Os layouts prontos se ajustam sozinhos para não haver botões sobrepostos em celulares pequenos ou tablets;
- **perfis:** cinco perfis iniciais (Celular pequeno, Celular grande, Modo canhoto, Modo destro, Personalizado), com criar, duplicar, renomear, excluir, exportar (arquivo JSON) e importar;
- **simulação:** este aparelho, celular pequeno, Android com barra de navegação, iPhone com recorte e tablet, nas duas orientações, com a área segura marcada. Botões sobrepostos aparecem em vermelho;
- **Testar comandos:** toca-se nos botões da simulação e o editor mostra o comando executado, sem afetar a partida;
- **Salvar** grava o perfil no aparelho e ativa-o na hora; **Restaurar padrão** volta ao Clássico destro. As posições são guardadas em coordenadas relativas à tela, e os botões nunca entram nas áreas de recorte ou nas barras do sistema.

### Instalar como aplicativo (iOS e Android)

O jogo é um aplicativo web instalável (PWA): ganha ícone na tela inicial, abre em tela cheia na horizontal e funciona sem internet depois da primeira abertura (o cooperativo precisa de internet).

- **Android (Chrome, Edge, Samsung Internet):** menu **Instalar no celular → Instalar agora**, ou no menu do navegador (⋮) → **Instalar app**.
- **iPhone e iPad:** abra o link no **Safari** → **Compartilhar** → **Adicionar à Tela de Início**. No iPhone, a tela cheia só existe com o app instalado, porque o Safari não a oferece para páginas.

Publicar nas lojas (Google Play e App Store) é possível a partir desta mesma versão, empacotando o aplicativo web, mas exige contas de desenvolvedor pagas e revisão das lojas.

### Atualizar o jogo publicado

Envie as alterações para a branch `main`. O fluxo `.github/workflows/publicar.yml` publica a `main` pelo deploy oficial do GitHub Pages (fonte: "GitHub Actions"), sem permissão de escrita no repositório. A nova versão aparece no endereço em um ou dois minutos. Se o navegador ainda mostrar a versão antiga, recarregue com Ctrl+F5.

## Como executar

### Opção 1: arquivo único (mais simples)

Abra `dist/vertice.html` com um duplo clique. Não precisa de servidor, porque o arquivo já contém todo o código, o CSS e o Three.js.

### Opção 2: código-fonte modular (para estudar ou modificar)

Os módulos ES (`<script type="module">`) não carregam via `file://`, então é preciso um servidor local. Na pasta do projeto, rode:

```bash
python3 -m http.server 8000
```

Depois abra `http://localhost:8000` no navegador. Também funciona com `npx serve` ou com qualquer outro servidor estático.

### Gerar novamente o arquivo único

```bash
npm install
```

```bash
npm run build
```

Requer Node.js 18 ou mais recente. O script `build.mjs` empacota os módulos com esbuild e grava `dist/vertice.html`.

Navegadores recomendados: Chrome, Edge ou Firefox atualizados. Clique na tela para capturar o mouse; a tecla Esc libera o cursor e pausa a partida.

## Modo História

Campanha individual do **Agente Falcão**, da unidade tática, com farda própria, contra a organização criminosa **Crakem**, liderada pelo terrorista **Vugo**. Os criminosos usam codinomes fictícios.

| Missão | Cenário | Objetivo |
|---|---|---|
| 1. Resgate no Distrito Ferrugem | Distrito Ferrugem (dia) | localizar 3 reféns, prender ou neutralizar 7 criminosos e escoltar os reféns até a viatura |
| 2. Contagem regressiva | Ferrugem à Noite | descobrir em qual de três prédios está o artefato e desarmá-lo antes do fim da contagem |
| 3. A caçada a Vugo | Selva Esmeralda | identificar Vugo, impedir a fuga de barco e capturá-lo vivo |
| 4. Olho no alto | Ruínas de Aruanã | do alto, proteger Lima, Prado e Reis, neutralizar o atirador "Agulha" e recuperar as provas |

As quatro operações formam uma história só. Cada uma abre com uma cena curta no próprio cenário e fecha com outra, que leva à seguinte (clique ou toque avança; Enter ou **Pular** encerra a cena). O que se faz numa missão muda a próxima: registrar o material suspeito no depósito antecipa as pistas da missão 2; desarmar o artefato sem erro marca os guarda-costas no radar da missão 3; render Vugo sem disparar contra ele revela a posição de Agulha na missão 4. A quarta missão reconhece se Vugo já foi preso.

Depois da missão 4 vem o encerramento, com a tela **VÉRTICE** e o desempenho da campanha: pontuação acumulada, presos, rendidos, abatidos, civis protegidos, estrelas e classificação final (Falcão de Ouro com 11 ou 12 estrelas, de Prata com 8 a 10, de Bronze abaixo disso).

Regras comuns a todas as missões:

- **Voz de prisão:** mire num suspeito e pressione **E** (no celular, o botão **AÇÃO**). A chance de rendição é maior se ele estiver desprevenido, ferido, perto e sem comparsas ao lado. Criminosos muito feridos também podem se render sozinhos;
- **Algemar e interagir:** aproxime-se e **segure E** (algemar, libertar refém, abrir o painel do artefato);
- **Pontuação:** criminoso preso 400, rendido sem algemas 200, abatido 100, missão sem alarme 600, bônus de tempo; atirar em quem já se rendeu tira 500 ("uso excessivo da força"). Cada criminoso conta uma vez só; quem é morto depois de se render não vale os 100 pontos. Cada missão vale até três estrelas: a pontuação define o nível, e a terceira exige também proteção (sem excesso de força e sem agente caído) e conclusão dentro da meta de tempo. O melhor resultado fica salvo.

**Armas:** cada missão tem o seu equipamento padrão, e em **Escolher armas** dá para levar qualquer arma do arsenal (principal, pistola e lâmina, inclusive a Ciclone R6 e a bazuca). A escolha fica guardada por missão e não altera o arsenal das partidas. Durante a missão, B (ou ARMAS) também troca.

Detalhes de cada missão:

1. **Resgate:** se o alarme soar, o resgate inteiro, até a viatura, precisa terminar em 90 segundos. Os reféns só avançam com o agente por perto. Falha se um refém for atingido pelo agente (explosões contam) ou se o tempo acabar.
2. **Bomba:** o artefato fica num de três prédios, sorteado a cada partida. O detector mostra a força do sinal e o bipe acelera com a proximidade; a Central dá pistas do setor. No painel, cortam-se os fios na ordem dos símbolos do visor (teclas 1 a 4 ou toque); um fio fora de ordem tira 25 segundos. Tempo: 5 min (Recruta), 4 min (Soldado), 3 min 10 s (Veterano).
3. **Captura:** Vugo foge quando percebe o agente. Os tiros o ferem, mas não o matam: ferido, ele se rende. Render Vugo sem disparar contra ele vale 500 pontos extras.
4. **Atirador de elite:** o agente começa no alto de um bloco de pedra com o Seresta .338. Camuflado, só é localizado por alguns segundos depois de cada disparo (ou se um criminoso chegar muito perto). A equipe avança de ponto em ponto quando o caminho está livre. Falha se toda a equipe cair ou se um civil for atingido.

Falhas comuns: o agente ser abatido.

## Luneta, vento e birutas

**Luneta.** Nos rifles de precisão, o botão direito (no celular, o botão LUNETA) alterna dois níveis de ampliação (no Seresta, cerca de 4× e 16×). A arma sobe até o olho, a imagem se fecha num túnel e a ampliação cresce suavemente; a precisão total vale quando a imagem estabiliza. O retículo depende do rifle (veja Rifles de precisão). No Seresta e na Locomotiva .50 é mil-dot de segundo plano focal, como nas lunetas táticas de longo alcance: fica fixo no centro, tem o mesmo tamanho nos dois níveis e, na ampliação máxima, cada ponto vale 1 mil (1 metro a 1.000 m, 10 cm a 100 m). Use os pontos para compensar o vento e a queda.

**Vento.** Toda partida tem vento, com direção e intensidade que mudam aos poucos: cada condição dura de 25 a 45 segundos e há pequenas rajadas naturais. O vento desvia os projéteis conforme o "atraso" do projétil no ar (lag = c · D² / v0), então o efeito cresce com o quadrado da distância: quase nada nos tiros curtos dos mapas e bastante no estande. A mira não corrige o vento automaticamente. No multijogador, o anfitrião envia o vento para todos.

**Birutas.** Há birutas em todos os mapas (sobre telhados, rochedos e ao longo da raia do estande). Elas mostram exatamente o vento usado pela física: apontam para onde o vento sopra, ficam murchas e penduradas sem vento, caídas no meio com vento moderado e esticadas na horizontal com vento forte, e tremulam mais quanto mais forte ele é. Não mostram números.

**Indicador na tela** (opcional, em Configurações → Interface): seta da direção relativa ao seu olhar e três barras (fraco, moderado, forte), sem números.

## Rifles de precisão

Nove rifles de precisão, todos com luneta, retículo próprio, sons, recuo e animações independentes, e integrados ao vento e à balística. Os nomes indicam a inspiração sem reproduzir marcas.

| Rifle | Ação | Calibre | Luneta e retículo | Distância prevista |
|---|---|---|---|---|
| Seresta .338 | ferrolho | .338 Lapua Magnum | 4–16×, mil-dot | 30 a 300 m |
| Locomotiva .50 | semiautomática | .50 BMG | 4–18×, mil-dot; bipé e freio de boca | 100 a 1.000 m |
| Telégrafo-63 | semiautomática | 7,62 × 54 mm R | 4–15×, montada à esquerda, com chevrons, escala de deriva e curva de distância | 50 a 600 m |
| Sépia .338 LM | ferrolho | .338 Lapua Magnum | tática 4–20×, retículo em árvore (mrad); chassi moderno e supressor | 100 a 1.200 m |
| Farol .50 LR | ferrolho | .50 BMG | 6–50× em três ampliações, retículo em árvore no primeiro plano focal | 1.000 a 2.000 m |
| Realejo 14,5 | ferrolho, 5 tiros | 14,5 × 114 mm | 6–24×, retículo em malha no primeiro plano focal | 1.000 a 4.000 m |
| Lamparina 14,5 | tiro único | 14,5 × 114 mm | 7–35×, retículo em árvore no primeiro plano focal | 1.000 a 4.000 m |
| Vitrola 12,7 | ferrolho, 5 tiros (bullpup) | 12,7 × 108 mm | 4–16×, mil-dot | 300 a 2.000 m |
| Matinê 12,7 | semiautomática, 5 tiros | 12,7 × 108 mm | 4–20×, retículo em árvore | 300 a 1.800 m |

**Pinturas.** Os nove rifles de luneta saem com as cores originais. No arsenal ou na tela do estande dá para escolher uma pintura opcional: Arara, Chiclete, Galáxia, Melancia, Onça, Raio, Festa, Mar ou Pipa. As estampas são desenhadas pelo código (js/pinturas.js).

Todos os rifles têm nomes e desenhos fictícios, sem vínculo com fabricantes: a Locomotiva .50 é um semiautomático pesado de grande calibre, o Telégrafo-63 um semiautomático leve de luneta lateral, o Sépia um ferrolho de chassi moderno e o Farol um projeto para distâncias extremas. A Locomotiva e o Farol atravessam dois alvos. A Locomotiva recua com a culatra e o Telégrafo com o ferrolho a cada tiro; o Sépia e o Farol exigem o ciclo do ferrolho (o do Farol é mais lento). O Sépia é suprimido: o disparo é um estalo abafado. A ficha de cada arma no arsenal mostra categoria, calibre, luneta, distância prevista, ação, ampliações e barras de dano, cadência, precisão, alcance, mobilidade, estabilidade e controle de recuo.

No retículo de primeiro plano focal (Farol, Realejo e Lamparina), o desenho cresce com a ampliação e cada marca vale sempre 1 mil. Nos de segundo plano focal (os demais), o retículo tem tamanho fixo e está calibrado na ampliação máxima.

**Lunetas de longo alcance** (fuzis e rifles de precisão, no arsenal ou na tela do estande), com nomes e desenhos fictícios:
- **Águia 4,5–27×50 FFP:** retículo em árvore iluminado em vermelho: régua horizontal de ±10,5 mil, haste até 34 mil, réguas de deriva nas linhas pares e pontos nas ímpares.
- **Boreal 5–25×56 FFP:** marcas de 0,2 mil, centro aberto com ponto e grade de pontos para vento.
- **Lince 6–24×50 FFP:** retículo em malha, com escala de 0,1 mil, marcas de 0,2 mil e pontos de queda e vento.
- **Cume 3–12×50:** três postes grossos e ponto central aceso (segundo plano focal, calibrada em 12×).

A ampliação mostrada na ocular é a real em relação à visão normal do jogo.

## Armas pesadas: Ciclone R6 e bazuca

Duas armas restritas, com modelo, sons, recuo e animações próprios:

- **Ciclone R6** (metralhadora rotativa de seis canos, 7,62 × 51 mm): os canos precisam girar antes de disparar (cerca de meio segundo segurando o gatilho ou o botão direito, que só gira sem atirar). Dispara 1.500 tiros por minuto de uma cinta de 300, esquenta com rajadas longas (barra "CANOS" no HUD) e trava por superaquecimento até esfriar. Deixa o jogador lento (62% da velocidade) e não tem mira.
- **Bazuca** (foguete de 84 mm): o foguete voa a 48 m/s com leve queda e explode ao bater no cenário ou num combatente. O dano cai com a distância do centro (raio de 5,5 m), só atinge quem está à vista da explosão (paredes protegem) e fere também quem disparou muito perto, pela metade. Um foguete por recarga, cinco de reserva. A ogiva aparece no tubo quando ele está carregado.

**Onde usar:**

- **Modo história:** a tela da missão tem a opção **Arma principal** (padrão da missão, Ciclone R6 ou bazuca), que vale para as quatro missões.
- **Treino:** escolha no arsenal.
- **Partidas (equipe e mata-mata, inclusive no multijogador):** as escolhas do arsenal não valem; o jogador entra com o Tempest. A **foto do professor** (Prof. Esp. Abraão Junio de Souza Costa) aparece emoldurada numa parede sorteada a cada partida; quem chegar perto e apertar **E** (no celular, **AÇÃO**) recebe a Ciclone R6. Uma **caixa de armamento** em outro local sorteado entrega a bazuca do mesmo jeito. Só uma pessoa por vez fica com cada arma; quando ela cai, perde a arma, e a foto (ou a caixa) reaparece em outro lugar depois de 8 segundos. Os bots não pegam essas armas.

No multijogador, o anfitrião sorteia os locais, decide quem pegou e resolve o dano das explosões; os convidados veem a foto, a caixa, os foguetes e as explosões conforme o anfitrião. Um convidado que declare uma arma pesada sem tê-la pegado aparece com o rifle padrão, e os foguetes dele são recusados.

## Centro de treinamento

No menu principal, **Centro de treinamento** leva a um complexo com duas áreas (dá para ir de uma à outra a pé):

**Estande de longa distância**
- Raia de 24 m de largura que sai do galpão de tiro e vai até uma barreira de terra a 230 m, com placas de distância e birutas.
- **Pista padrão:** alvos de aço com anéis de 1 a 10 pontos a 25, 50, 100, 150 e 200 m. Ao serem atingidos, balançam, e o "tim" do aço chega com atraso nas distâncias longas (velocidade do som).
- Painel de observação: mostra a face do alvo com os últimos impactos e diz a distância do centro (por exemplo, "6 cm abaixo, 4 cm à direita").
- **Pista extrema:** a barreira do fundo some e o terreno se abre até o horizonte; os alvos ficam a 500, 1.000, 1.500 e 2.000 m (diâmetros de 2 a 5,2 m), em ângulos diferentes para que nenhum encubra outro. O projétil leva segundos para chegar (cerca de 1,4 s a 1.000 m e 3,5 s a 2.000 m com o Farol .50): o acerto, ou a nuvem de poeira do erro, aparece depois do tempo de voo. Um observador informa o desvio em metros e em miliradianos, a unidade do retículo em árvore, para o ajuste do disparo seguinte. Birutas maiores ao longo da pista continuam legíveis pela luneta.
- **Pista ultra:** alvos a 2.500, 3.000, 3.500 e 4.000 m, com o terreno acompanhando a curvatura da Terra.
- **Torres da luneta:** setas do teclado ou botões do painel, 0,1 mil por clique (com Shift, 1 mil); Backspace zera. A tabela de tiro pode ser escondida para treinar.
- **Ajuste automático** (tecla V ou botão no painel, só no modo livre): regula as torres e, se preciso, a regulagem da mira para o alvo apontado, considerando distância, gravidade e ar, vento do momento, giro do projétil e rotação da Terra, e mostra a parcela de cada um. No desafio fica desligado.
- **Escalada e camuflagem:** Espaço (ou o botão Pular) sobe em caixas, pilhas, barris, contêineres e árvores (mapa de selva). Na copa o jogador fica camuflado para os bots até atirar.
- **Cobertura atravessável:** a munição atravessa madeira (caixas, troncos, barris da selva) e plástico (bombonas da cidade), com menos dano (65% e 80% por objeto, até três). Vale para jogadores e bots. Concreto, metal e barro param o projétil.
- **Guia das lunetas:** no menu principal, explica cada retículo letra por letra e calcula um tiro de exemplo.
- **Rifle:** Seresta, Locomotiva .50, Telégrafo-63, Sépia .338, Farol .50, Realejo, Lamparina, Vitrola ou Matinê; o menu mostra calibre, luneta e distância prevista de cada um.
- **Física em todo disparo** (js/balistica.js): cada tiro é um projétil em voo, calculado em passos de 2 ms com gravidade, arrasto do ar (tabelas padrão G1 e G7, coeficiente balístico, velocidade e massa típicos de cada calibre), vento e altura da mira sobre o cano. O acerto acontece onde e quando a trajetória encontra a placa, o poste, o muro ou o chão. Entram também o giro do projétil, a rotação e a curvatura da Terra, em valores aproximados de jogo. O estande fica a 20° de latitude sul e o rumo da pista é escolhido no menu. A mira vem regulada na distância padrão de cada arma (Seresta 100 m, Sépia 200 m, Locomotiva e Telégrafo 300 m, Farol 1.000 m, pistolas 25 m); a tecla Z ou o botão no painel muda a regulagem. O painel traz a **tabela de tiro**: quantos mil o projétil chega abaixo (▼) ou acima (▲) do centro em cada distância, sem vento.
- **Desempenho do rifle:** ao escolher a arma, o menu mostra um gráfico de área da velocidade do projétil pela distância, o alcance, uma tabela e as barras de estatística (js/grafico.js).
- **Luneta:** escolha ali mesmo a do rifle, a mesma do arsenal.
- **Vento** (cenários de treino): sem vento, fraco, moderado ou forte lateral, frontal, traseiro ou variável. Com o Seresta, 5 m/s de vento lateral deslocam o impacto cerca de 7 cm a 200 m e 2,2 m a 1.000 m.
- **Livre** ou **Desafio**: dois alvos por distância, da mais curta à mais longa, um disparo cada; os pontos do anel valem mais quanto maior a distância (na pista padrão, 25 m vale 1× e 200 m vale 8×; na extrema, 500 m vale 2× e 2.000 m vale 8×).

**Dojô · cortes em bambu**
- Doze suportes de bambu. Golpe leve corta na diagonal (alternando o lado); golpe pesado (botão direito ou MIRA) corta na horizontal. O corte acontece na altura da mira, a parte de cima cai, e o bambu é reposto quando fica curto.
- Katana ou nodachi (que alcança mais longe).
- **Livre** ou **Desafio de 60 segundos**: corte o bambu marcado com o tipo de corte pedido (100 pontos; tipo errado, 40). Cortes seguidos em até 2,5 s multiplicam os pontos, até 5×.

Os recordes dos desafios ficam salvos no aparelho.

## Perfil

**Perfil.** Em **Perfil**, cada pessoa cria o próprio perfil:

- apelido de 2 a 16 caracteres (letras, números, espaço, ponto, hífen e sublinhado); palavrões e ofensas comuns são recusados, porque o apelido aparece para os outros jogadores;
- tom de pele (7 opções), cor dos olhos (6), estilo de cabelo (8) e cor do cabelo (6);
- camuflagem da farda (6: mata, deserto, urbano, digital, tigrado e noturno);
- **cabeça:** nenhum, capacete tático (corte alto, trilhos laterais e suporte para visão noturna), capacete antidistúrbio (cobre as orelhas, com viseira e proteção de nuca), capacete clássico (aba em volta) ou capuz de fleece com gola alta; os capacetes contornam o formato da cabeça e encaixam sobre a balaclava e as máscaras;
- **rosto:** nenhum, balaclava, máscara de tela ou máscara de gás (com dois filtros laterais e válvula central);
- **cor do equipamento** (5: preto, azul-marinho, cinza, verde-oliva e areia);
- **sigla SWAT** opcional no colete (costas e peito, no lugar da mochila) e, com o capacete antidistúrbio, na viseira.

Todos os personagens (soldados, bots, Comandante, SWAT, criminosos da Crakem e civis) têm corpo modelado no Blender: `assets/corpo.bin`, `civis.bin`, `rostos.bin`, `comandante.bin` e `equipamentos.bin`. O editor oferece quatro rostos, e de longe o jogo usa uma versão leve de cada peça. Todas as peças ficam livres desde o início. São só visuais: não protegem e não aparecem na visão em primeira pessoa. A máscara de gás não encaixa com o capuz nem com o capacete antidistúrbio (o editor bloqueia a combinação), e o cabelo fica escondido sob capacete, capuz ou balaclava. Metade dos bots também usa capacete ou máscara.

**Câmera lenta do projétil** (`js/bulletcam.js`): quando o seu tiro na cabeça vai eliminar um adversário a 8 m ou mais, a câmera segue a bala do cano até o alvo. Vale nas partidas contra bots e no modo história; nas salas com outras pessoas não acontece. Um clique ou toque pula a cena. Em Configurações → Gráficos: sempre, só com rifles de precisão ou desligada.

O uniforme em si (colete, cinto, coturnos, luvas e as cores da equipe) é igual para todos; a camuflagem muda só a estampa da farda e das mangas. O personagem aparece em 3D, girando, com um close do rosto. O perfil fica salvo só no navegador do aparelho e pode ser apagado a qualquer momento.

O apelido aparece no placar e no feed de eliminações e é o nome usado nas salas multijogador (um apelido recusado vira "Jogador N"). Os bots usam codinomes de bichos do Brasil (Raposa, Coruja, Jaguar…), com número quando há muitos ("Lobo 2"). No multijogador, a aparência de cada jogador é enviada aos outros.

## Efeitos nas mortes

(`js/mortes.js`) A queda depende do tiro: direção, parte atingida, arma e distância. Há cinco: tombar (de costas, de bruços ou de lado), ser arremessado (escopeta de perto, calibres pesados, explosão), ajoelhar e cair para a frente, desmontar no lugar (cabeça) e bater na parede e escorregar até sentar. O plano é decidido por quem calcula o dano e enviado aos demais na sala, então todos veem a mesma queda. A arma sai das mãos e cai no chão.

No tiro na cabeça, o corpo fica inteiro e o sangue aparece só no ponto atingido, sem respingos no cenário nem poça.

Configurações → Gráficos → **Sangue nas mortes**: completo (borrifo, mancha na roupa, respingos e poça), leve (só o borrifo do impacto) ou sem sangue.

## Níveis e ranking TOP 100

Cada partida concluída rende pontos: a missão cumprida vale a pontuação do relatório; o desafio do estande vale os pontos × 5, e o do dojô, os pontos; nas partidas (equipe ou mata-mata, contra bots ou no multijogador), cada eliminação vale 50, na cabeça mais 25, e a vitória 300. Missões falhadas, treino livre e partidas abandonadas não contam. Os pontos somam o **nível** (500 pontos para o nível 2, 2.000 para o 3, 4.500 para o 4…), salvo no aparelho e mostrado no menu e no fim de cada partida.

Com perfil criado, os pontos também vão para o **Ranking** (menu principal), que mostra os 100 primeiros com apelido, nível, pontos e partidas. O ranking usa um banco de dados no Supabase:

- O jogo usa só a chave pública (anon), que permite chamar três funções do banco e nada mais; a tabela não pode ser lida nem alterada diretamente.
- O servidor valida cada envio: limite por partida (história 6.000, treino 4.000, partidas 6.000), no máximo 120 pontos por segundo de jogo, um envio a cada 20 segundos e apelido válido.
- Cada aparelho tem um identificador e um segredo aleatórios; só o hash do segredo fica no servidor, então ninguém altera nem apaga o registro de outra pessoa. Em **Ranking → Remover meus dados do ranking**, a pessoa apaga o próprio registro.
- Como o jogo roda no navegador, alguém com conhecimento técnico ainda pode forjar pontuações dentro desses limites; registros suspeitos podem ser apagados no painel do Supabase (Table Editor → ranking).

**Ativação:** a chave pública já está em `js/ranking.js`. Falta executar o script `supabase/ranking.sql` no painel do projeto (SQL Editor → New query → Run); pelo celular, a página `supabase/` do site (https://profabraaojr.github.io/Vertice-em-360/supabase/) tem um botão para copiar o script, um link direto para o editor SQL e uma verificação do ranking. Até lá, o ranking aparece como "em preparação".

## Mapas

A tela **Jogar** (e a sala cooperativa) permite escolher entre quatro mapas, todos com 104 × 104 m, bases simétricas e cenário modelado no Blender:

| Mapa | Ambiente |
|---|---|
| Distrito Ferrugem | Complexo industrial de dia: depósitos, escritórios e pátio de contêineres |
| Ferrugem à Noite | O mesmo distrito sob a lua, com postes e interiores iluminados. A tecla **X** liga os óculos de visão noturna, disponíveis só neste mapa. No escuro, os bots também enxergam menos |
| Selva Esmeralda | Clareiras entre árvores altas, moitas que escondem (mas não param balas), rochas e cabanas de bambu |
| Ruínas de Aruanã | Templo de pedra ao entardecer: colunatas, câmaras, muros em ruínas e pirâmides no horizonte |

## Multijogador (até 8 jogadores)

No menu **Multijogador**, qualquer jogador cria uma sala privada e vira o anfitrião. Os colegas entram com o **código de 6 caracteres** ou pelo **link de convite** (que já abre com o código preenchido). Cada sala comporta até 8 jogadores, em dois times de até 4.

**Na sala de espera:**

- todos veem quem entrou, em qual time e quem está pronto;
- cada jogador escolhe seu time (Vanguarda ou Sentinela) e marca **Estou pronto**;
- há um chat para combinar a partida;
- o anfitrião escolhe a modalidade, o formato, o mapa, a dificuldade dos bots e o número de rodadas, e inicia a partida quando todos estiverem prontos.

**Modalidades:**

| Modalidade | Como funciona |
|---|---|
| PvP | Os jogadores se dividem em dois times e competem entre si. Vagas vazias podem ser preenchidas por bots |
| Cooperativo | Até 4 jogadores na mesma equipe contra bots (1 a 8 inimigos), com opção de completar a equipe com bots aliados. Formatos: rodadas por eliminação ou treinamento com renascimento |

Durante a partida, **Enter** ou **T** abre o chat (no celular, o botão CHAT). No fim, todos voltam à sala com **Voltar à sala** e podem jogar de novo sem reconectar.

**Como funciona por dentro:** o computador do anfitrião roda as regras, os bots e o dano; os demais enviam movimento, mira, disparos e golpes, e recebem o estado do mundo cerca de 20 vezes por segundo. A conexão é direta entre os aparelhos (WebRTC). O serviço público e gratuito PeerJS (0.peerjs.com) só serve para encontrar a sala pelo código, e os servidores de retransmissão (TURN) do PeerJS entram em ação quando a rede bloqueia a conexão direta (comum em redes de escola e 4G).

**Limitações:**

- o anfitrião precisa manter o jogo aberto; se ele sair, a sala se encerra;
- o desempenho e a conexão do anfitrião afetam todos;
- o servidor de salas e os de retransmissão são gratuitos e mantidos pelo projeto PeerJS, sem garantia de disponibilidade. Se estiverem fora do ar, há uma **conexão alternativa sem servidor** (troca manual de códigos) na própria tela, que funciona melhor entre aparelhos da mesma rede;
- o movimento de cada jogador é decidido no próprio aparelho, o que pressupõe confiança entre os participantes.

## Licença

O código está sob a licença **MIT** (arquivo `LICENSE`). Não são licenciados: a fotografia `assets/professor.jpg`, com o nome e a formação do professor (direito de imagem e LGPD), e o nome e a identidade visual "VÉRTICE" (`TRADEMARKS.md`). Componentes de terceiros mantêm as próprias licenças (`THIRD_PARTY_NOTICES.md`).

## Segurança

Proteções em vigor (revisadas na verificação de segurança do projeto):

- **Retransmissão das salas (TURN):** quando a rede não deixa dois aparelhos se ligarem direto, o jogo usa o servidor de retransmissão da Cloudflare. A função `supabase/functions/turn` entrega credenciais que valem 4 horas; a chave da Cloudflare fica nos segredos do Supabase (`CF_TURN_KEY_ID` e `CF_TURN_API_TOKEN`). Sem esses segredos, as salas funcionam só com os servidores padrão.
- **Sem segredos no código:** o repositório tem só a chave pública do Supabase, feita para ficar no site; tokens e chaves secretas nunca são gravados.
- **Sem injeção de código na página:** apelidos, chat e ranking são exibidos como texto, nunca como HTML.
- **Multijogador (o anfitrião é a autoridade):** cada mensagem de um convidado é conferida. Números inválidos e mensagens grandes demais são descartados. Os disparos respeitam a cadência e o pente de cada arma, e só valem com as armas do equipamento do convidado (ou com a arma pesada que ele pegou). O deslocamento é limitado à velocidade máxima de corrida, sem teletransporte, e as trocas de armas aceitam só armas existentes, cada uma na sua categoria.
- **Nomes e chat:** o nome de quem entra na sala passa pelo mesmo filtro do apelido (um nome recusado vira "Jogador N"); no chat, palavras ofensivas viram asteriscos, e cada convidado envia no máximo uma mensagem por segundo (cinco a cada dez segundos).
- **Ranking:** o servidor valida cada envio (ver *Níveis e ranking TOP 100*): limite por partida, no máximo 120 pontos por segundo medidos pelo relógio do servidor, 60.000 pontos por dia por jogador, 60 jogadores novos por hora, apelidos ofensivos recusados e o registro de cada aparelho protegido por um segredo próprio.
- **Publicação e dependências:** o site é publicado pelo deploy oficial do GitHub Pages, sem permissão de escrita no repositório; os workflows usam ações fixadas pelo código da versão; o Dependabot verifica semanalmente as dependências npm e as ações (`.github/dependabot.yml`); o CodeQL analisa o código a cada envio (`.github/workflows/codeql.yml`); as bibliotecas em `vendor/` conferem com os pacotes oficiais do npm (`sha256sum -c vendor/CHECKSUMS`, dentro da pasta `vendor`).
- **Política de segurança de conteúdo (CSP):** o `index.html` só executa scripts do próprio site e só se conecta ao ranking (Supabase) e às salas (PeerJS); o arquivo único `dist/vertice.html` não usa essa política, porque tem os scripts embutidos.
- **Moderação do ranking:** jogadores podem ser bloqueados pela tabela `ranking_ban`; os comandos estão no fim de `supabase/ranking.sql`.
- **Relato de vulnerabilidades:** veja `SECURITY.md` (relato privado, nunca em issue pública).

Limites conhecidos: como o jogo roda no navegador, quem altera o próprio jogo ainda consegue, por exemplo, mirar automaticamente; o anfitrião confia na direção dos tiros informada pelos convidados. No multijogador, os aparelhos se conectam diretamente (WebRTC), então os jogadores de uma sala podem ver o endereço IP uns dos outros. O site carrega fontes do Google.

## Controles

| Tecla | Ação |
|---|---|
| W A S D | Caminhar |
| Shift | Correr (não dispara enquanto corre) |
| C ou Ctrl | Agachar: mais precisão e passos silenciosos |
| Espaço | Pular (dá para subir em caixas baixas) |
| Mouse / botão esquerdo | Mirar / disparar |
| Botão direito | Mira de precisão; no rifle de precisão, alterna dois níveis de luneta |
| R | Recarregar |
| 1, 2, 3, Q, roda do mouse | Arma principal, secundária, espada, última arma |
| Com a espada | Esquerdo corta, direito desfere golpe pesado |
| G | Lançar granada (com o lança-granadas acoplado) |
| F | Inspecionar a arma |
| E | Modo história: voz de prisão (mirando) · segurar para algemar ou libertar refém |
| X | Óculos de visão noturna (mapa noturno) |
| B | Seleção de armas |
| Tab | Placar |
| Esc | Pausa |

## O que está implementado

**Modos.** *Equipe contra equipe* (Vanguarda × Sentinela) em rodadas de eliminação, com fase de preparação, cronômetro de 1:55 e vitória por número de rodadas; quando o tempo acaba, vence a equipe com mais sobreviventes ou, em caso de empate, a que tem mais vida somada. *Mata-mata*, todos contra todos, com renascimento em pontos seguros e limite de eliminações ou de tempo. *Treinamento*, com bots que renascem continuamente, munição infinita, estatísticas de precisão e a opção de bots que não revidam.

**Armas.** Vinte e oito armas, incluindo as armas pesadas restritas (Ciclone R6 e bazuca): pistolas (VP-9 e Brasa .50), submetralhadora (Ratel MK2), rifles de assalto (Tempest AR-K e Kestrel M7), rifles de precisão (Seresta .338, Locomotiva .50, Telégrafo-63, Sépia .338 LM, Farol .50 LR, Realejo 14,5, Lamparina 14,5, Vitrola 12,7 e Matinê 12,7), escopeta (Bulldog 12), energia (Manoplas Fulgor) e corpo a corpo (katanas Kaze e Nodachi Raijin). Cada uma tem dano, multiplicador na cabeça, cadência, pente, reserva, tempo de recarga, recuo vertical e horizontal, dispersão (que cresce com movimento, salto e disparos seguidos e diminui agachado ou mirando), queda de dano com a distância, mobilidade, modelo 3D e som próprios.

**Miras e dispositivos de boca.** Em **Seleção de armas**, abaixo da prévia, cada arma aceita uma mira (ferro, ponto vermelho, holográfica, prisma 4×, telescópica 4–9×, LPVO 1–6×, laser, noturna e térmica) e um dispositivo de boca (silenciador, freio, compensador, quebra-chamas, compensador linear, choque, multifunção, reforçador de recuo, lança-granadas). A lista muda conforme a arma: revólveres não aceitam silenciador, o choque é da escopeta e o lança-granadas é dos fuzis. Os efeitos valem de fato: com o silenciador, por exemplo, os bots só ouvem o tiro a 13 m, em vez de 50 m. A escolha fica salva por arma e aparece para os demais na sala online, onde o anfitrião confere cada opção.

**Arsenal ampliado.** Quatro armas curtas (Guará .380, 15 tiros; Flecha .22 Competição, 16 tiros e ponto vermelho; Cobalto 9, 19 tiros e placas azuis; Trovão .357, revólver de 7 tiros), dois fuzis de 5,56 mm (Albatroz 5,56, modular, 600 tiros por minuto; Arraia BP, compacto, com o carregador atrás do gatilho e luneta integrada) e duas facas (Baioneta Serrilha e Moreia Tantō), mais rápidas e de menor alcance que as espadas. Os nomes são fictícios; capacidade, calibre, cano e cadência seguem as fichas de referência, e dano, precisão e recuo foram definidos para o equilíbrio do jogo.

**Mãos em primeira pessoa.** As mãos usam luvas táticas montadas por código: cada dedo tem três falanges que afinam da base à ponta, levemente achatadas, com saliência e vinco nas articulações, protetores de borracha nos nós e pontas reforçadas; a palma tem o volume das bases do polegar e do mínimo, e o dorso é abaulado. O tecido tem trama fina, costuras, vincos de dobra e um brilho rasante que contorna os dedos. Os dedos se fecham junta por junta até encostar na arma (punho, guarda-mão, cabo ou barra de apoio), então a pegada se adapta a cada modelo.

**Manoplas e katanas.** As manoplas são a arma secreta do modo história: não aparecem no arsenal nem nas partidas, e é preciso achar o estojo escondido em cada missão. As Manoplas Fulgor são um par de punhos de armadura, modelados no Blender, que disparam feixes de luz em golpes alternados; o feixe não perde força com a distância, atravessa até três combatentes em linha (as paredes o detêm) e as células se recarregam com R, batendo um punho no outro. As espadas ocupam um terceiro espaço (tecla 3): o botão esquerdo corta em sequência, o direito desfere um golpe pesado, e um golpe pelas costas causa o dobro de dano. A Katana Kaze é leve e rápida; a Nodachi Raijin tem mais alcance e dano, com golpes mais lentos. Parte dos bots tem perfil de espadachim e avança com a lâmina.

**Jogabilidade.** Física de colisão por caixas alinhadas, subida em obstáculos baixos, agachamento com verificação de teto, corrida, passos audíveis, recuo que volta sozinho e pode ser compensado com o mouse, disparos instantâneos (hitscan) com caixas de acerto para cabeça, tronco e pernas, proteção breve ao renascer e câmera de morte. No modo por equipes, o jogador eliminado acompanha um colega.

**Bots.** Visão com campo de 120° e checagem de linha de visada; audição de disparos e de passos de corrida; navegação por A* na grade do mapa, com suavização do trajeto e detecção de travamento; tempo de reação, erro de mira que diminui enquanto acompanham o alvo, controle de recuo e rajadas variáveis conforme a dificuldade (Recruta, Soldado, Veterano, Elite); movimento lateral durante o combate, distância preferida por tipo de arma, recuo tático quando estão com pouca vida, troca para a pistola quando o pente acaba e reação ao dano, virando-se para quem atirou.

**Interface.** Mira dinâmica que abre conforme a dispersão real, marcador de acerto (na cabeça e eliminação), barra de vida, munição, arma equipada, barra de recarga, cronômetro, placar das equipes com indicadores de sobreviventes, radar giratório, feed de eliminações, indicador da direção do dano, vinheta de vida baixa, luneta e placar completo no Tab.

**Menus.** Tela inicial, seleção de partida (modo, quantidade de bots, dificuldade, limites), seleção de armas com atributos e silhueta, configurações gráficas (qualidade, escala de renderização, campo de visão, contador de FPS), volumes (geral, efeitos e música), sensibilidade do mouse e da luneta, inversão do eixo vertical, cor e estilo da mira, menu de pausa e tela de resultados. As preferências ficam salvas no navegador.

**Áudio.** Disparos sintetizados por arma, com ambiência, recargas em etapas, ferrolho e bombeamento, passos, impactos por material (concreto, madeira e metal), zunido de projéteis que passam perto, sons de interface e de rodada, posicionamento 3D dos sons dos bots e música generativa opcional.

**Otimização.** A geometria estática é unida por material (poucas chamadas de desenho), barris e marcas de bala são instanciados, partículas e traçantes vêm de conjuntos pré-alocados, as luzes de clarão são fixas (o que evita recompilar shaders) e há quatro níveis de qualidade, além da escala de renderização ajustável.

## Estrutura do código

```
index.html          telas, HUD e menus
css/style.css       identidade visual e layout responsivo
js/main.js          renderizador, laço principal, transições de estado
js/game.js          regras dos modos, rodadas, disparos, dano, renascimento
js/player.js        movimento, câmera, recuo e uso das armas pelo jogador
js/bot.js           percepção, navegação e combate dos bots
js/combatant.js     base comum (vida, armas, caixas de acerto)
js/weapon.js        munição, cadência, recarga e dispersão
js/config.js        armas, equipes, dificuldades, modos
js/map.js           layouts e temas dos quatro mapas, geometria, colisores, radar
js/physics.js       colisão e raycast contra o cenário
js/nav.js           A* e suavização de trajetos
js/guns.js          modelos detalhados das armas (perfis extrudados, materiais, reflexos)
js/rifles.js        modelos dos demais rifles de luneta
js/acessorios.js    miras e dispositivos de boca: dados, armas compatíveis e ficha ajustada
js/pecas.js         modelos 3D dos acessórios e ponto do laser
js/termica.js       imagem térmica (corpos em branco)
js/arsenal.js       modelos das pistolas, do revólver, dos fuzis e das facas do arsenal ampliado
js/heavy.js         modelos da Ciclone R6 (canos giratórios) e da bazuca
js/ordnance.js      foguetes, explosões, foto do professor e caixa de armamento
js/ranking.js       pontos, níveis e ranking TOP 100 (Supabase)
supabase/ranking.sql tabela e funções do ranking (executar no painel do Supabase)
js/preview.js       prévia 3D das armas no arsenal
js/andar.js         o andar: passada sem patinar, quadril, balanço dos braços e carga na mão
js/hero.js          personagens com corpo humano (malhas do Blender, poses, rostos, versão leve para longe)
js/cenario.js       cenário dos mapas: arquitetura e peças do Blender (assets/mapas/), vegetação e entorno
js/manoplas.js      Manoplas Fulgor (arma secreta do modo história): modelo (assets/manoplas.*), poses de quem joga e batida da recarga
js/arms.js          braços em primeira pessoa (luvas do Blender, manga que dobra) e gestos de cada arma (tabela GESTURES), usados também pelos bots
js/models.js        ponto de entrada dos personagens e das armas
js/profiles.js      perfil do jogador (apelido, validação, aparência) e camuflagens
js/touch.js         controles de toque (joystick, mira por arraste, botões) a partir do layout ativo
js/touchlayout.js   comandos, layouts prontos, perfis, geometria e exportação dos controles de toque
js/controleditor.js editor "Personalizar controles"
js/story.js         modo história: campanha, motor de missões, rendição, prisão, reféns e relatório
js/hands.js         mãos enluvadas articuladas da visão em primeira pessoa (falanges, articulações, tecido)
js/training.js      centro de treinamento: estande de longa distância e dojô de bambus
js/pinturas.js      cores e estampas dos rifles de luneta
js/grafico.js       gráfico de desempenho do rifle no centro de treinamento
js/apresentacao.js  tela de abertura com a logo e o desenvolvedor
js/guia.js          guia das lunetas
js/scope.js         luneta: ocular, retículos (mil-dot, chevrons, árvore; segundo ou primeiro plano focal) e transição
js/balistica.js     física do projétil no estande: gravidade, arrasto (G1/G7), vento, regulagem e tabela de tiro
js/wind.js          vento dinâmico, desvio balístico, birutas e indicador
js/pwa.js           instalação como aplicativo e registro do service worker
js/lobby.js         sala de espera: times, pronto, configurações do anfitrião e chat
js/chat.js          chat durante a partida
vendor/peerjs.min.js  biblioteca PeerJS (salas por código e retransmissão)
sw.js               service worker (cache para abrir sem internet)
manifest.webmanifest  dados do aplicativo instalável (nome, ícones, tela cheia)
js/viewmodel.js     arma em primeira pessoa e animações
js/effects.js       partículas, traçantes, marcas de bala, clarões
js/hud.js           interface durante a partida e radar
js/menu.js          navegação, seleção de armas, configurações
js/audio.js         síntese de efeitos e música (Web Audio)
js/input.js         teclado, mouse e captura do ponteiro
js/textures.js      texturas procedurais em canvas
js/settings.js      preferências persistentes
vendor/             Three.js r160 (licença MIT)
```

## Editando o mapa

Cada mapa é uma grade de caracteres em `js/map.js` (constantes `TOP_URBAN`, `TOP_JUNGLE` e `TOP_RUINS`), associada a um tema visual em `THEMES`. Cada caractere corresponde a 2 × 2 m: `#` parede, `w` janela, `d` porta, `x` caixa baixa, `X` pilha de caixas, `K` contêiner, `b` barris, `T` árvore, `o` coluna, `v` moita, `,` piso coberto, `.` piso externo, `Z` base da Sentinela. A metade inferior é gerada por espelhamento pontual, o que garante simetria entre as bases. Colisores, navegação dos bots, pontos de renascimento e radar são recalculados automaticamente.

## Parâmetro de depuração

`?nolock` na URL dispensa a captura do ponteiro, o que é útil em testes automatizados. No console, `window.__vertice` dá acesso ao estado do jogo.
