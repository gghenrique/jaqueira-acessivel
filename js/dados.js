/* =========================================================================
   DADOS DO LEVANTAMENTO — Parque da Jaqueira (Recife/PE)
   -------------------------------------------------------------------------
   Edite este arquivo para trocar/acrescentar pontos do levantamento.
   - lat/lng: coordenadas WGS84 (as do Google Maps / GPS do celular).
   - verificado: false = posição aproximada (ainda não conferida em campo).
     Use o "Modo levantamento" no app para arrastar o pino até o lugar
     exato e depois "Exportar dados" para gerar o arquivo atualizado.
   - status: 'acessivel' | 'atencao' | 'barreira'
   - perfis: quem é impactado: 'cadeirante' | 'baixa-visao' | 'idoso'
   ========================================================================= */

window.JAQUEIRA = {
  // Centro aproximado do parque (referência: Rua do Futuro, Jaqueira)
  centro: [-8.0369, -34.9047],
  zoomInicial: 17,

  pontos: [
    {
      id: 'p1',
      nome: 'Entrada principal (Rua do Futuro)',
      lat: -8.0365, lng: -34.9036,
      status: 'acessivel',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.2 (Acessos)',
      descricao: 'Acesso nivelado, largura livre ampla e rampa suave na chegada pela Rua do Futuro.',
      verificado: false, foto: null
    },
    {
      id: 'p2',
      nome: 'Pista de cooper (rota principal)',
      lat: -8.0371, lng: -34.9045,
      status: 'acessivel',
      perfis: ['cadeirante', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.3 (Rotas acessíveis / pisos)',
      descricao: 'Pavimento contínuo, firme e regular em quase toda a volta principal do parque.',
      verificado: false, foto: null
    },
    {
      id: 'p3',
      nome: 'Banheiro adaptado (área central)',
      lat: -8.0369, lng: -34.9052,
      status: 'atencao',
      perfis: ['cadeirante', 'idoso'],
      nbr: 'NBR 9050:2020 — 7 (Sanitários)',
      descricao: 'Sanitário acessível existente, porém com sinalização pouco visível e área de aproximação estreita em horários cheios.',
      verificado: false, foto: null
    },
    {
      id: 'p4',
      nome: 'Acesso à Capela',
      lat: -8.0377, lng: -34.9054,
      status: 'barreira',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.3 (Desníveis) e 5.4 (Sinalização tátil)',
      descricao: 'Degrau e piso em pedra irregular, sem rampa contínua nem piso tátil de alerta.',
      verificado: false, foto: null
    },
    {
      id: 'p5',
      nome: 'Estacionamento (vagas reservadas)',
      lat: -8.0362, lng: -34.9032,
      status: 'atencao',
      perfis: ['cadeirante', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.14 (Vagas reservadas)',
      descricao: 'Pintura das vagas para PcD e idosos desgastada e trecho com desnível até a faixa de pedestres.',
      verificado: false, foto: null
    },
    {
      id: 'p6',
      nome: 'Área de descanso e bancos',
      lat: -8.0379, lng: -34.9041,
      status: 'acessivel',
      perfis: ['idoso', 'cadeirante'],
      nbr: 'NBR 9050:2020 — 8.9 (Assentos em espaços externos)',
      descricao: 'Bancos com encosto, à sombra, com espaço lateral livre para cadeira de rodas.',
      verificado: false, foto: null
    },
    {
      id: 'p7',
      nome: 'Travessia da ciclovia',
      lat: -8.0370, lng: -34.9038,
      status: 'barreira',
      perfis: ['baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.12 (Travessias) e 5.4 (Sinalização tátil)',
      descricao: 'Cruzamento entre pedestres e bicicletas sem piso tátil de alerta nem contraste visual no piso.',
      verificado: false, foto: null
    },
    {
      id: 'p8',
      nome: 'Parquinho / área infantil',
      lat: -8.0374, lng: -34.9060,
      status: 'acessivel',
      perfis: ['cadeirante', 'baixa-visao', 'idoso'],
      nbr: 'NBR 9050:2020 — 6.1 (Rotas acessíveis)',
      descricao: 'Entorno amplo, com rota de aproximação livre e boa iluminação natural.',
      verificado: false, foto: null
    }
  ],

  // Rota acessível recomendada: sequência de IDs de pontos.
  // A linha é redesenhada automaticamente quando um pino é movido.
  rotaAcessivel: ['p1', 'p2', 'p6', 'p8']
};
