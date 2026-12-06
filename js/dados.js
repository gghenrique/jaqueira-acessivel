/* =========================================================================
   DADOS DO LEVANTAMENTO — Parque da Jaqueira (Recife/PE)
   -------------------------------------------------------------------------
   Edite este arquivo para trocar/acrescentar pontos, caminhos ou roteiros.
   - lat/lng: coordenadas WGS84 (Google Maps / GPS do celular).
   - verificado: false = posição aproximada (ainda não conferida em campo).
     Use o "Modo levantamento" no app para arrastar o pino até o lugar
     exato e depois "Exportar dados" ou "Exportar dados.js".
   - status: 'acessivel' | 'atencao' | 'barreira'
   - categoria: 'acesso' | 'lazer' | 'esporte' | 'cultura' | 'apoio' | 'circulacao'
   - destino: true se o ponto aparece na lista de destinos visitáveis da rota.
   - perfis: 'cadeirante' | 'baixa-visao' | 'idoso'
   ========================================================================= */

window.JAQUEIRA = {
  centro: [-8.0371, -34.9046],
  zoomInicial: 17,

  categorias: {
    acesso:     { rotulo: 'Acessos e estacionamento', icone: '🚪' },
    lazer:      { rotulo: 'Lazer e descanso',         icone: '🌳' },
    esporte:    { rotulo: 'Esporte e bicicletas',     icone: '🚴' },
    cultura:    { rotulo: 'Cultura e história',       icone: '⛪' },
    apoio:      { rotulo: 'Apoio e serviços',         icone: '🚻' },
    circulacao: { rotulo: 'Circulação e alertas',     icone: '⚠' }
  },

  pontos: [
    {
      id: 'p1',
      nome: 'Entrada principal (Rua do Futuro)',
      categoria: 'acesso',
      destino: true,
      lat: -8.03650, lng: -34.90360,
      status: 'acessivel',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.2 (Acessos)',
      descricao: 'Acesso nivelado, largura livre ampla e rampa suave na chegada pela Rua do Futuro, ligando diretamente às alamedas pavimentadas.',
      referencia: 'Portão principal na Rua do Futuro, ponto de referência inicial do parque.',
      verificado: false, foto: null
    },
    {
      id: 'p2',
      nome: 'Pista de cooper (1.000 m)',
      categoria: 'esporte',
      destino: true,
      lat: -8.03710, lng: -34.90450,
      status: 'acessivel',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.3 (Rotas acessíveis / pisos)',
      descricao: 'Anel principal pavimentado com 1.000 metros, superfície firme, contínua e regular em quase toda a volta do parque.',
      referencia: 'Faixa principal de caminhada e corrida que contorna o interior arborizado.',
      verificado: false, foto: null
    },
    {
      id: 'p3',
      nome: 'Banheiro adaptado (área central)',
      categoria: 'apoio',
      destino: true,
      lat: -8.03690, lng: -34.90520,
      status: 'atencao',
      perfis: ['cadeirante', 'idoso'],
      nbr: 'NBR 9050:2020 — 7 (Sanitários)',
      descricao: 'Sanitário acessível existente junto ao núcleo de apoio, porém com sinalização pouco visível e área de aproximação estreita em horários cheios.',
      referencia: 'Bloco de sanitários ao lado do posto central de apoio.',
      verificado: false, foto: null
    },
    {
      id: 'p4',
      nome: 'Capela de N. S. da Conceição (1766)',
      categoria: 'cultura',
      destino: true,
      lat: -8.03775, lng: -34.90540,
      status: 'barreira',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.3 (Desníveis) e 5.4 (Sinalização tátil)',
      descricao: 'Patrimônio histórico do século XVIII. O acesso ao adro apresenta degrau e piso em pedra irregular, sem rampa contínua nem piso tátil de alerta.',
      referencia: 'Capela histórica branca de 1766 no quadrante sudoeste do parque.',
      verificado: false, foto: null
    },
    {
      id: 'p5',
      nome: 'Estacionamento (vagas reservadas)',
      categoria: 'acesso',
      destino: true,
      lat: -8.03620, lng: -34.90320,
      status: 'atencao',
      perfis: ['cadeirante', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.14 (Vagas reservadas)',
      descricao: 'Vagas reservadas para PcD e pessoas idosas próximas à Rua do Futuro, mas com pintura desgastada e trecho de fluxo misto até a faixa de pedestres.',
      referencia: 'Bolsão de estacionamento junto à entrada nordeste (Rua do Futuro).',
      verificado: false, foto: null
    },
    {
      id: 'p6',
      nome: 'Área de descanso e Jardins de Burle Marx',
      categoria: 'lazer',
      destino: true,
      lat: -8.03785, lng: -34.90415,
      status: 'acessivel',
      perfis: ['idoso', 'cadeirante', 'baixa-visao'],
      nbr: 'NBR 9050:2020 — 8.9 (Assentos em espaços externos)',
      descricao: 'Bancos com encosto sob sombra arbórea, próximos aos jardins paisagísticos, com espaço lateral livre para cadeira de rodas e descanso no trajeto.',
      referencia: 'Jardins sombreados e bancos com encosto no setor sudeste.',
      verificado: false, foto: null
    },
    {
      id: 'p7',
      nome: 'Travessia da ciclovia (sem piso tátil)',
      categoria: 'circulacao',
      destino: false,
      lat: -8.03698, lng: -34.90378,
      status: 'barreira',
      perfis: ['baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.12 (Travessias) e 5.4 (Sinalização tátil)',
      descricao: 'Cruzamento entre pedestres e ciclovia (1.100 m) sem piso tátil de alerta nem contraste visual no piso, gerando risco de colisão com bicicletas.',
      referencia: 'Cruzamento do anel da ciclovia no lado leste, abaixo dos quiosques.',
      verificado: false, foto: null
    },
    {
      id: 'p8',
      nome: 'Parquinho / área infantil',
      categoria: 'lazer',
      destino: true,
      lat: -8.03740, lng: -34.90600,
      status: 'acessivel',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.1 (Rotas acessíveis)',
      descricao: 'Área infantil ampla com entorno pavimentado livre, boa visibilidade e espaços de aproximação para acompanhantes em cadeira de rodas.',
      referencia: 'Cercado colorido com brinquedos infantis no setor oeste.',
      verificado: false, foto: null
    },
    {
      id: 'p9',
      nome: 'Academia da Cidade (ginástica)',
      categoria: 'esporte',
      destino: true,
      lat: -8.03662, lng: -34.90435,
      status: 'acessivel',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.1 e 8.2 (Circulação e áreas de permanência)',
      descricao: 'Polo da Academia da Cidade com equipamentos ao ar livre, piso regular no entorno e ligação direta à alameda principal.',
      referencia: 'Área de aparelhos de ginástica e alongamento perto da entrada norte.',
      verificado: false, foto: null
    },
    {
      id: 'p10',
      nome: 'Área de bicicletas e estação Bike PE',
      categoria: 'esporte',
      destino: true,
      lat: -8.03642, lng: -34.90392,
      status: 'acessivel',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.11 (Faixa livre de circulação)',
      descricao: 'Estação de bicicletas compartilhadas e acesso ao circuito da ciclovia (1.100 m). Pátio plano com atenção recomendada para fluxo de ciclistas.',
      referencia: 'Estação de bicicletas logo à direita de quem entra pela Rua do Futuro.',
      verificado: false, foto: null
    },
    {
      id: 'p11',
      nome: 'Pista de bicicross (BMX) e patinação',
      categoria: 'esporte',
      destino: true,
      lat: -8.03668, lng: -34.90612,
      status: 'atencao',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.3 (Pisos) e 5 (Sinalização)',
      descricao: 'Área esportiva com pista de bicicross e espaço de patinação/skate. O entorno permite observação, mas há bordas irregulares e fluxo intenso de bicicletas.',
      referencia: 'Pista de terra com rampas de BMX e quadra de patinação no canto noroeste.',
      verificado: false, foto: null
    },
    {
      id: 'p12',
      nome: 'Posto de apoio, administração e bebedouros',
      categoria: 'apoio',
      destino: true,
      lat: -8.03682, lng: -34.90485,
      status: 'acessivel',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 8.5 (Bebedouros) e 9 (Mobiliário)',
      descricao: 'Ponto central com administração do parque, apoio da Guarda Municipal e bebedouros. Excelente referência de orientação no meio do parque.',
      referencia: 'Edificação central de apoio, segurança e bebedouros.',
      verificado: false, foto: null
    },
    {
      id: 'p13',
      nome: 'Quiosques e área de alimentação',
      categoria: 'apoio',
      destino: true,
      lat: -8.03688, lng: -34.90345,
      status: 'acessivel',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.11 (Faixa livre) e 9.2 (Balcões)',
      descricao: 'Conjunto de quiosques de água de coco, lanches e bancos próximos ao setor leste, com piso plano e acesso direto pela entrada principal.',
      referencia: 'Quiosques de lanches e água de coco no setor leste.',
      verificado: false, foto: null
    },
    {
      id: 'p14',
      nome: 'Anfiteatro / espaço cultural ao ar livre',
      categoria: 'cultura',
      destino: true,
      lat: -8.03752, lng: -34.90468,
      status: 'acessivel',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 10.3 (Espaços culturais e de eventos)',
      descricao: 'Esplanada aberta utilizada para apresentações, feiras e encontros comunitários, conectada diretamente às alamedas pavimentadas.',
      referencia: 'Esplanada aberta central, entre a pista de cooper e a capela.',
      verificado: false, foto: null
    },
    {
      id: 'p15',
      nome: 'Entrada sul (Av. Rui Barbosa)',
      categoria: 'acesso',
      destino: true,
      lat: -8.03828, lng: -34.90472,
      status: 'atencao',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.12.7 (Rebaixamento de calçada)',
      descricao: 'Portão de acesso pela Av. Rui Barbosa. Possui passagem ampla, mas o rebaixamento externo de calçada tem inclinação acentuada e poças em dias de chuva.',
      referencia: 'Portão sul do parque na Av. Rui Barbosa.',
      verificado: false, foto: null
    },
    {
      id: 'p16',
      nome: 'Trecho com raízes e desnível no piso',
      categoria: 'circulacao',
      destino: false,
      lat: -8.03755, lng: -34.90562,
      status: 'barreira',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.3.2 e 6.3.4.1 (Regularidade de piso)',
      descricao: 'Raízes de árvores de grande porte levantaram placas do calçamento entre o parquinho e a capela, formando degraus abruptos com risco de queda ou travamento de rodas.',
      referencia: 'Caminho arborizado entre o Parquinho e a lateral oeste da Capela.',
      verificado: false, foto: null
    }
  ],

  /* =======================================================================
     REDE DE CAMINHOS INTERNOS (Grafo para cálculo de rotas acessíveis)
     - nosCaminho: entroncamentos intermediários para a linha acompanhar as
       alamedas reais do parque (sem cortar gramados em linha reta).
     - arestas: conexões bidirecionais entre pontos/nós com condição de
       acessibilidade, piso, referência visual/tátil e ponto de atenção.
     ======================================================================= */
  nosCaminho: [
    {
      id: 'n_norte',
      nome: 'Entroncamento norte da Pista de Cooper',
      lat: -8.03660, lng: -34.90495,
      referencia: 'Cruzamento pavimentado entre a área central de apoio e o setor noroeste.'
    },
    {
      id: 'n_oeste',
      nome: 'Alça oeste da Pista de Cooper',
      lat: -8.03705, lng: -34.90572,
      referencia: 'Curva pavimentada que liga o banheiro central, o bicicross e o parquinho.'
    },
    {
      id: 'n_sul_leste',
      nome: 'Curva sudeste da Pista de Cooper',
      lat: -8.03750, lng: -34.90392,
      referencia: 'Curva sombreada ligando a ciclovia leste aos jardins de Burle Marx.'
    },
    {
      id: 'n_sul_central',
      nome: 'Alameda sul (acesso Rui Barbosa)',
      lat: -8.03795, lng: -34.90468,
      referencia: 'Entroncamento sul entre o anfiteatro, os jardins e o portão da Av. Rui Barbosa.'
    },
    {
      id: 'n_capela_aprox',
      nome: 'Alameda pavimentada da Capela',
      lat: -8.03772, lng: -34.90505,
      referencia: 'Alameda reta com vista frontal para a torre branca da Capela (1766).'
    }
  ],

  arestas: [
    {
      de: 'p5', para: 'p1',
      acessibilidade: 'atencao',
      piso: 'Calçada externa com travessia do estacionamento',
      referencia: 'Siga pela frente do estacionamento até o portão principal na Rua do Futuro.',
      atencao: 'Fluxo misto de veículos e pintura das vagas desgastada — redobre a atenção ao atravessar.',
      perfisRestritos: ['cadeirante', 'idoso']
    },
    {
      de: 'p1', para: 'p10',
      acessibilidade: 'acessivel',
      piso: 'Pavimento regular amplo e plano',
      referencia: 'Logo após o portão da Rua do Futuro, a estação de bicicletas fica visível à direita.',
      atencao: null
    },
    {
      de: 'p1', para: 'p13',
      acessibilidade: 'acessivel',
      piso: 'Calçamento plano e firme',
      referencia: 'Siga à esquerda da entrada principal acompanhando os quiosques de água de coco e lanches.',
      atencao: null
    },
    {
      de: 'p13', para: 'p10',
      acessibilidade: 'acessivel',
      piso: 'Pátio pavimentado contínuo',
      referencia: 'Ligação plana entre os quiosques e a área de bicicletas junto à entrada principal.',
      atencao: null
    },
    {
      de: 'p10', para: 'p9',
      acessibilidade: 'acessivel',
      piso: 'Alameda pavimentada nivelada',
      referencia: 'Continue pela alameda interna avistando os aparelhos da Academia da Cidade à frente.',
      atencao: 'Movimento de bicicletas chegando à estação Bike PE — mantenha-se na faixa de pedestres.',
      perfisRestritos: ['baixa-visao']
    },
    {
      de: 'p9', para: 'p2',
      acessibilidade: 'acessivel',
      piso: 'Asfalto regular da Pista de Cooper',
      referencia: 'Ao passar pela Academia da Cidade, acesse o anel pavimentado da Pista de Cooper.',
      atencao: null
    },
    {
      de: 'p9', para: 'p12',
      acessibilidade: 'acessivel',
      piso: 'Pavimento contínuo e plano',
      referencia: 'Siga rumo ao centro do parque tendo o Posto de Apoio e os bebedouros como referência.',
      atencao: null
    },
    {
      de: 'p12', para: 'p2',
      acessibilidade: 'acessivel',
      piso: 'Pavimento regular contínuo',
      referencia: 'Conexão direta entre o posto central de apoio e o anel principal da Pista de Cooper.',
      atencao: null
    },
    {
      de: 'p12', para: 'p3',
      acessibilidade: 'acessivel',
      piso: 'Piso pavimentado em nível',
      referencia: 'Os sanitários adaptados ficam imediatamente ao lado do Posto de Apoio central.',
      atencao: 'Área de aproximação dos banheiros pode ficar estreita em horários de pico.',
      perfisRestritos: ['cadeirante']
    },
    {
      de: 'p12', para: 'n_norte',
      acessibilidade: 'acessivel',
      piso: 'Alameda pavimentada larga',
      referencia: 'Mantenha o Posto de Apoio à esquerda seguindo para o quadrante noroeste.',
      atencao: null
    },
    {
      de: 'n_norte', para: 'p11',
      acessibilidade: 'atencao',
      piso: 'Piso pavimentado com transição lateral',
      referencia: 'Acompanhe o alambrado até a pista de bicicross (BMX) e área de patinação.',
      atencao: 'Fluxo de bicicletas e patins nas bordas da pista — atenção ao se aproximar.',
      perfisRestritos: ['baixa-visao', 'idoso']
    },
    {
      de: 'p11', para: 'n_oeste',
      acessibilidade: 'atencao',
      piso: 'Calçamento regular sombreado',
      referencia: 'Contorne a lateral oeste da pista de bicicross em direção ao parquinho infantil.',
      atencao: 'Sombra densa de árvores reduz o contraste visual do piso no fim da tarde.',
      perfisRestritos: ['baixa-visao']
    },
    {
      de: 'p3', para: 'n_oeste',
      acessibilidade: 'acessivel',
      piso: 'Alameda pavimentada regular',
      referencia: 'Saindo dos banheiros adaptados, siga para oeste até a curva da Pista de Cooper.',
      atencao: null
    },
    {
      de: 'n_oeste', para: 'p8',
      acessibilidade: 'acessivel',
      piso: 'Pavimento contínuo plano e sombreado',
      referencia: 'O cercado colorido e os brinquedos do Parquinho ficam logo à direita.',
      atencao: null
    },
    {
      de: 'p8', para: 'p16',
      acessibilidade: 'barreira',
      piso: 'Calçamento levantado por raízes de árvores',
      referencia: 'Caminho arborizado ligando o parquinho à lateral oeste da capela.',
      atencao: 'Barreira crítica (NBR 9050 — 6.3): placas soltas e degraus por raízes com risco de queda e travamento de rodas.',
      perfisRestritos: ['cadeirante', 'baixa-visao', 'idoso']
    },
    {
      de: 'p16', para: 'p4',
      acessibilidade: 'barreira',
      piso: 'Pedra irregular com desníveis',
      referencia: 'Aproximação lateral oeste da fachada histórica da Capela (1766).',
      atencao: 'Barreira crítica: piso irregular sem rampa contínua nem piso tátil de alerta.',
      perfisRestritos: ['cadeirante', 'baixa-visao', 'idoso']
    },
    {
      de: 'p2', para: 'p14',
      acessibilidade: 'acessivel',
      piso: 'Asfalto regular da Pista de Cooper',
      referencia: 'Siga pelo eixo central do parque até a esplanada aberta do Anfiteatro.',
      atencao: null
    },
    {
      de: 'p14', para: 'n_capela_aprox',
      acessibilidade: 'acessivel',
      piso: 'Alameda pavimentada plana',
      referencia: 'A partir do Anfiteatro, siga para sudoeste avistando a fachada branca da Capela.',
      atencao: null
    },
    {
      de: 'n_capela_aprox', para: 'p4',
      acessibilidade: 'barreira',
      piso: 'Adro histórico em pedra irregular com degrau',
      referencia: 'Chegada à entrada frontal da Capela de N. S. da Conceição (1766).',
      atencao: 'Barreira no acesso final: degrau e pedra irregular sem piso tátil (NBR 9050 — 6.3 e 5.4). A rota conduziu pelo trajeto mais seguro até a aproximação.',
      perfisRestritos: ['cadeirante', 'baixa-visao', 'idoso']
    },
    {
      de: 'p14', para: 'p6',
      acessibilidade: 'acessivel',
      piso: 'Pavimento firme com áreas de descanso',
      referencia: 'Contorne os jardins de Burle Marx até os bancos sombreados com espaço lateral para cadeira de rodas.',
      atencao: null
    },
    {
      de: 'p14', para: 'n_sul_central',
      acessibilidade: 'acessivel',
      piso: 'Alameda pavimentada contínua',
      referencia: 'Siga em linha reta rumo ao setor sul do parque (Av. Rui Barbosa).',
      atencao: null
    },
    {
      de: 'n_sul_central', para: 'p6',
      acessibilidade: 'acessivel',
      piso: 'Pista pavimentada plana',
      referencia: 'Área de bancos com encosto e sombra visível ao longo da curva sul.',
      atencao: null
    },
    {
      de: 'n_sul_central', para: 'n_capela_aprox',
      acessibilidade: 'acessivel',
      piso: 'Calçamento regular plano',
      referencia: 'Alameda sul com vista direta para a Capela histórica à esquerda.',
      atencao: null
    },
    {
      de: 'n_sul_central', para: 'p15',
      acessibilidade: 'atencao',
      piso: 'Pavimento com rebaixamento inclinado na saída',
      referencia: 'Portão sul voltado para a Av. Rui Barbosa.',
      atencao: 'Rebaixamento de calçada externo com inclinação acentuada e acúmulo de água em dias chuvosos.',
      perfisRestritos: ['cadeirante', 'idoso']
    },
    {
      de: 'p13', para: 'p7',
      acessibilidade: 'barreira',
      piso: 'Travessia da ciclovia sem contraste nem piso tátil',
      referencia: 'Passagem leste entre os quiosques e a ciclovia (1.100 m).',
      atencao: 'Barreira (NBR 9050 — 6.12 e 5.4): cruzamento ativo de bicicletas sem piso tátil de alerta nem contraste visual.',
      perfisRestritos: ['baixa-visao', 'idoso']
    },
    {
      de: 'p7', para: 'n_sul_leste',
      acessibilidade: 'barreira',
      piso: 'Borda da ciclovia sem sinalização tátil',
      referencia: 'Acompanha a curva leste da ciclovia em direção aos jardins.',
      atencao: 'Fluxo contínuo de ciclistas em velocidade — prefira o desvio pelo anel central.',
      perfisRestritos: ['baixa-visao', 'idoso']
    },
    {
      de: 'p7', para: 'p2',
      acessibilidade: 'atencao',
      piso: 'Transição entre ciclovia e pista de cooper',
      referencia: 'Ligação do setor leste ao anel interno da pista de caminhada.',
      atencao: 'Atenção ao cruzar a faixa da ciclovia antes de acessar a pista de cooper.',
      perfisRestritos: ['baixa-visao', 'idoso']
    },
    {
      de: 'n_sul_leste', para: 'p6',
      acessibilidade: 'acessivel',
      piso: 'Pavimento regular e sombreado',
      referencia: 'Siga sob as árvores até os bancos da Área de Descanso e Jardins de Burle Marx.',
      atencao: null
    }
  ],

  // Rota recomendada padrão (exibida quando "Mostrar rota acessível recomendada" está ativa)
  rotaAcessivel: ['p1', 'p10', 'p9', 'p12', 'p3', 'n_oeste', 'p8', 'n_oeste', 'p3', 'p12', 'p2', 'p14', 'p6'],

  // Roteiros temáticos prontos para demonstração rápida
  roteirosSugeridos: [
    {
      id: 'rot_acessivel',
      nome: 'Circuito 100% Acessível',
      partida: 'p1',
      destinos: ['p9', 'p12', 'p8', 'p6']
    },
    {
      id: 'rot_familia',
      nome: 'Família & Descanso',
      partida: 'p1',
      destinos: ['p13', 'p8', 'p3', 'p6']
    },
    {
      id: 'rot_esporte',
      nome: 'Esporte & Bike',
      partida: 'p1',
      destinos: ['p10', 'p9', 'p11', 'p2']
    },
    {
      id: 'rot_cultural',
      nome: 'Histórico (Capela + Anfiteatro)',
      partida: 'p1',
      destinos: ['p14', 'p4', 'p6']
    }
  ]
};
