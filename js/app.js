/* =========================================================================
   Jaqueira Acessível — lógica principal
   Mapa oficial (Esri / Leaflet 1.9.4) + Planejador de Rotas Acessíveis
   ========================================================================= */
(function () {
  'use strict';

  const CHAVE_DADOS = 'jaqueira_acessivel_v4';
  const CHAVE_PREFS = 'jaqueira_acessivel_prefs_v1';
  const BASE = window.JAQUEIRA;
  const ROTAS = window.JAQUEIRA_ROTAS;
  const $ = (id) => document.getElementById(id);

  const STATUS = {
    acessivel: { rotulo: 'Acessível', icone: '✓' },
    atencao:   { rotulo: 'Atenção',   icone: '!' },
    barreira:  { rotulo: 'Barreira',  icone: '✕' }
  };
  const PERFIS = {
    cadeirante: 'cadeira de rodas',
    'baixa-visao': 'baixa visão',
    idoso: 'pessoa idosa'
  };
  const ehCelular = () => window.matchMedia('(max-width: 800px)').matches;
  const movimentoReduzido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const toque = window.matchMedia('(pointer: coarse)').matches;
  const TAM_PINO = toque ? 42 : 34;

  /* ------------------------- Estado ------------------------- */
  const estado = {
    pontos: carregarDados(),
    rotaPadrao: BASE.rotaAcessivel.slice(),
    aba: 'explorar',
    perfil: 'todos',
    status: new Set(['acessivel', 'atencao', 'barreira']),
    busca: '',
    mostrarRotaPadrao: true,
    editando: false,
    selecionando: false,
    selecionado: null,
    editandoPontoId: null,
    fonte: 100,
    contraste: false,
    // Estado do planejador de rotas acessíveis
    partidaId: 'p1',
    partidaGps: null,
    destinosSelecionados: new Set(),
    priorizarAcessivel: true,
    mostrarRefsRota: true,
    rotaCalculada: null,
    // Modal de acompanhamento da rota
    rmModo: 'planejar',   // 'planejar' | 'seguir'
    rmMin: false,
    etapa: 0,             // índice da parada atual (== nº de paradas quando concluída)
    seguirGps: false,
    posGps: null
  };

  let focoAntesModal = null;
  let focoAntesCartao = null;

  function copiaBase() { return JSON.parse(JSON.stringify(BASE.pontos)); }

  function carregarDados() {
    try {
      const bruto = localStorage.getItem(CHAVE_DADOS);
      if (bruto) {
        const p = JSON.parse(bruto);
        if (Array.isArray(p) && p.length) return p;
      }
    } catch (_) { /* armazenamento indisponível */ }
    return copiaBase();
  }

  function salvarDados() {
    try {
      localStorage.setItem(CHAVE_DADOS, JSON.stringify(estado.pontos));
      return true;
    } catch (_) {
      toast('Memória do navegador cheia. Exporte os dados ou remova alguma foto.');
      return false;
    }
  }

  function carregarPreferencias() {
    try {
      const bruto = localStorage.getItem(CHAVE_PREFS);
      if (!bruto) return;
      const p = JSON.parse(bruto);
      if (typeof p.contraste === 'boolean') aplicarContraste(p.contraste, false);
      if (typeof p.fonte === 'number') aplicarFonte(p.fonte, false);
    } catch (_) {}
  }

  function salvarPreferencias() {
    try {
      localStorage.setItem(CHAVE_PREFS, JSON.stringify({ contraste: estado.contraste, fonte: estado.fonte }));
    } catch (_) {}
  }

  function visiveis() {
    const q = estado.busca.trim().toLowerCase();
    return estado.pontos.filter((p) => {
      if (!estado.status.has(p.status)) return false;
      if (estado.perfil !== 'todos' && !(p.perfis || []).includes(estado.perfil)) return false;
      if (q) {
        const cat = (BASE.categorias[p.categoria]?.rotulo || '').toLowerCase();
        const texto = `${p.nome} ${p.descricao} ${p.nbr || ''} ${p.referencia || ''} ${cat}`.toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  }

  /* ------------------------- Mapa ------------------------- */
  let mapa = null, camadaPinos = null, camadaRotaPadrao = null, camadaRotaAtiva = null, marcadorGps = null;
  const marcadores = new Map();

  function iniciarMapa() {
    if (typeof L === 'undefined') { $('aviso-mapa').hidden = false; return; }

    mapa = L.map('map', { zoomControl: false, maxZoom: 20 }).setView(BASE.centro, BASE.zoomInicial);
    L.control.zoom({ position: 'bottomleft' }).addTo(mapa);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(mapa);

    const esri = (servico, maxNativo) => L.tileLayer(
      `https://server.arcgisonline.com/ArcGIS/rest/services/${servico}/MapServer/tile/{z}/{y}/{x}`,
      { maxZoom: 20, maxNativeZoom: maxNativo, attribution: 'Mapa &copy; Esri e colaboradores' }
    );
    const ruas = esri('World_Street_Map', 19);
    const satelite = esri('World_Imagery', 19);
    const rotulos = esri('Reference/World_Transportation', 19);
    const nomes = esri('Reference/World_Boundaries_and_Places', 19);
    const topo = esri('World_Topo_Map', 19);

    ruas.addTo(mapa);

    L.control.layers({
      'Mapa de ruas': ruas,
      'Satélite': L.layerGroup([satelite, rotulos, nomes]),
      'Topográfico': topo
    }, null, { position: 'topright' }).addTo(mapa);

    camadaRotaPadrao = L.layerGroup().addTo(mapa);
    camadaRotaAtiva = L.layerGroup().addTo(mapa);
    camadaPinos = L.layerGroup().addTo(mapa);

    mapa.on('click', (e) => {
      if (estado.selecionando) abrirModalNovo(e.latlng.lat, e.latlng.lng);
    });

    setTimeout(() => mapa.invalidateSize(), 200);
    window.addEventListener('resize', () => mapa.invalidateSize());
  }

  function iconePino(p) {
    const s = STATUS[p.status] || STATUS.atencao;
    const classes = ['pino', p.status, p.verificado ? '' : 'aprox', estado.selecionado === p.id ? 'sel' : ''].join(' ');
    return L.divIcon({
      className: 'pino-wrap',
      html: `<div class="${classes}" style="width:${TAM_PINO}px;height:${TAM_PINO}px"><span>${s.icone}</span></div>`,
      iconSize: [TAM_PINO, TAM_PINO],
      iconAnchor: [TAM_PINO / 2, Math.round(TAM_PINO * 1.2)]
    });
  }

  function desenharMapa() {
    if (!mapa) return;
    camadaPinos.clearLayers();
    marcadores.clear();

    visiveis().forEach((p) => {
      const m = L.marker([p.lat, p.lng], {
        icon: iconePino(p),
        title: `${p.nome} — ${STATUS[p.status].rotulo}`,
        alt: `${p.nome} — ${STATUS[p.status].rotulo}`,
        draggable: estado.editando,
        keyboard: true,
        riseOnHover: true
      });
      m.on('click', () => { if (!estado.selecionando) abrirCartao(p.id); });
      m.on('drag', () => {
        const ll = m.getLatLng();
        p.lat = ll.lat; p.lng = ll.lng;
        desenharRotaPadrao();
      });
      m.on('dragend', () => {
        const ll = m.getLatLng();
        p.lat = +ll.lat.toFixed(6);
        p.lng = +ll.lng.toFixed(6);
        p.verificado = true;
        m.setIcon(iconePino(p));
        salvarDados();
        desenharLista();
        if (estado.selecionado === p.id) $('cartao-aprox').hidden = true;
        if (estado.rotaCalculada) recalcularRotaSilencioso();
        toast(`Posição de “${p.nome}” atualizada`);
      });
      camadaPinos.addLayer(m);
      marcadores.set(p.id, m);
    });

    desenharRotaPadrao();
    desenharRotaAtiva();
  }

  // Circuito acessível padrão do parque (escondido enquanto uma rota personalizada está ativa)
  function desenharRotaPadrao() {
    if (!mapa) return;
    camadaRotaPadrao.clearLayers();
    if (!estado.mostrarRotaPadrao || estado.rotaCalculada) return;

    const buscarNo = (id) =>
      estado.pontos.find((p) => p.id === id) ||
      (BASE.nosCaminho || []).find((n) => n.id === id);

    const coords = estado.rotaPadrao.map(buscarNo).filter(Boolean).map((n) => [n.lat, n.lng]);
    if (coords.length < 2) return;

    L.polyline(coords, { color: '#fff', weight: 9, opacity: .8, lineJoin: 'round', interactive: false }).addTo(camadaRotaPadrao);
    L.polyline(coords, { color: '#15803d', weight: 4.5, dashArray: '10 8', lineJoin: 'round' })
      .bindTooltip('Circuito acessível recomendado do parque', { sticky: true, className: 'rotulo-rota' })
      .addTo(camadaRotaPadrao);
  }

  // Rota personalizada calculada pelo usuário (colorida por nível de acessibilidade)
  function desenharRotaAtiva() {
    if (!mapa) return;
    camadaRotaAtiva.clearLayers();
    const rota = estado.rotaCalculada;
    if (!rota) return;

    const cores = { acessivel: '#15803d', atencao: '#d97706', barreira: '#c81e1e' };

    // Conector inicial se partiu do GPS fora de um nó exato
    if (rota.conectorGps) {
      L.polyline(
        [[rota.conectorGps.de.lat, rota.conectorGps.de.lng], [rota.conectorGps.para.lat, rota.conectorGps.para.lng]],
        { color: '#1d4ed8', weight: 4, dashArray: '6 6', opacity: .9 }
      ).bindTooltip('Aproximação até o caminho do parque', { sticky: true }).addTo(camadaRotaAtiva);
    }

    // Desenha cada trecho com contorno branco + cor da condição de acessibilidade
    const leg = limitesEtapa(rota, estado.etapa); // trecho atual (destacado); os demais ficam mais claros
    rota.trechos.forEach((t, ti) => {
      const atual = !leg || (ti >= leg.trechoIni && ti <= leg.trechoFim);
      const op = atual ? 1 : .4;
      L.polyline(t.coords, { color: '#ffffff', weight: atual && leg ? 12 : 10, opacity: .9 * op + .1, lineJoin: 'round', interactive: false }).addTo(camadaRotaAtiva);
      const label = t.nivel === 'acessivel'
        ? `Trecho acessível (${Math.round(t.dist)} m)`
        : (t.nivel === 'atencao' ? `Atenção neste trecho (${Math.round(t.dist)} m)` : `Barreira neste trecho (${Math.round(t.dist)} m)`);
      L.polyline(t.coords, {
        color: cores[t.nivel] || cores.acessivel,
        weight: atual && leg ? 8 : 6,
        opacity: op,
        dashArray: t.nivel === 'acessivel' ? null : '9 7',
        lineJoin: 'round'
      }).bindTooltip(`${label} · ${t.piso}`, { sticky: true }).addTo(camadaRotaAtiva);
    });

    // Marcador de partida (A)
    const pInicio = rota.passos[0];
    if (pInicio) {
      L.marker([pInicio.lat, pInicio.lng], {
        zIndexOffset: 900,
        icon: L.divIcon({
          className: 'pino-wrap',
          html: '<div class="pino-rota partida" aria-hidden="true">A</div>',
          iconSize: [30, 30], iconAnchor: [15, 15]
        })
      }).bindTooltip(pInicio.titulo, { direction: 'top' }).addTo(camadaRotaAtiva);
    }

    // Marcadores numerados de cada destino (1, 2, 3...)
    rota.passos.filter((p) => p.tipo === 'destino').forEach((dest, di) => {
      const estadoParada = di < estado.etapa ? ' feito' : (di === estado.etapa ? ' atual' : '');
      L.marker([dest.lat, dest.lng], {
        zIndexOffset: di === estado.etapa ? 990 : 950,
        icon: L.divIcon({
          className: 'pino-wrap',
          html: `<div class="pino-rota destino${estadoParada}" aria-hidden="true">${di < estado.etapa ? '✓' : dest.ordemDestino}</div>`,
          iconSize: [30, 30], iconAnchor: [15, 15]
        })
      }).bindTooltip(dest.titulo, { direction: 'top' }).on('click', () => {
        if (dest.pontoId) abrirCartao(dest.pontoId);
      }).addTo(camadaRotaAtiva);
    });

    // Pontos de atenção e referências de orientação destacados ao longo do trajeto
    if (estado.mostrarRefsRota) {
      rota.alertas.forEach((al) => {
        const cls = al.tipo === 'barreira' ? 'alerta-barreira' : 'alerta-atencao';
        const sym = al.tipo === 'barreira' ? '✕' : '!';
        L.marker([al.lat, al.lng], {
          zIndexOffset: 850,
          icon: L.divIcon({
            className: 'pino-wrap',
            html: `<div class="pino-rota ${cls}" aria-hidden="true">${sym}</div>`,
            iconSize: [26, 26], iconAnchor: [13, 13]
          })
        }).bindTooltip(`<strong>${escapar(al.titulo)}</strong><br>${escapar(al.texto)}`, { direction: 'top' })
          .on('click', () => { if (al.pontoId) abrirCartao(al.pontoId); })
          .addTo(camadaRotaAtiva);
      });

      rota.referencias.forEach((ref) => {
        L.marker([ref.lat, ref.lng], {
          zIndexOffset: 800,
          icon: L.divIcon({
            className: 'pino-wrap',
            html: '<div class="pino-rota ref-marco" aria-hidden="true">★</div>',
            iconSize: [24, 24], iconAnchor: [12, 12]
          })
        }).bindTooltip(`<strong>Referência: ${escapar(ref.nome)}</strong><br>${escapar(ref.texto)}`, { direction: 'top' })
          .on('click', () => abrirCartao(ref.id))
          .addTo(camadaRotaAtiva);
      });
    }
  }

  // Margens do enquadramento: deixam a rota livre do modal (lateral no computador, folha inferior no celular)
  function opcoesEnquadre() {
    const o = { maxZoom: 18, animate: !movimentoReduzido() };
    const visivel = !rm.el.hidden && getComputedStyle(rm.el).display !== 'none';
    if (visivel && ehCelular()) {
      o.paddingTopLeft = [30, 70];
      o.paddingBottomRight = [30, rm.el.offsetHeight + 24];
    } else if (visivel) {
      o.paddingTopLeft = [rm.el.offsetWidth + 44, 50];
      o.paddingBottomRight = [50, 50];
    } else {
      o.padding = [55, 55];
    }
    return o;
  }

  function enquadrarRota() {
    if (!mapa || !estado.rotaCalculada) return;
    const pts = [];
    estado.rotaCalculada.trechos.forEach((t) => { pts.push(t.coords[0], t.coords[1]); });
    if (estado.rotaCalculada.conectorGps) {
      pts.push([estado.rotaCalculada.conectorGps.de.lat, estado.rotaCalculada.conectorGps.de.lng]);
    }
    if (pts.length >= 2) mapa.fitBounds(L.latLngBounds(pts), opcoesEnquadre());
  }

  function enquadrarEtapa() {
    const r = estado.rotaCalculada;
    const leg = r && limitesEtapa(r, estado.etapa);
    if (!mapa || !leg) return enquadrarRota();
    const pts = [];
    for (let i = leg.trechoIni; i <= leg.trechoFim; i++) pts.push(r.trechos[i].coords[0], r.trechos[i].coords[1]);
    if (estado.posGps) pts.push([estado.posGps.lat, estado.posGps.lng]);
    if (pts.length >= 2) mapa.fitBounds(L.latLngBounds(pts), opcoesEnquadre());
  }

  function escapar(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ------------------------- Painel / lista de pontos ------------------------- */
  function desenharLista() {
    const ul = $('lista-pontos');
    const lista = visiveis();
    ul.innerHTML = '';
    if (!lista.length) {
      ul.innerHTML = '<li class="vazio">Nenhum ponto encontrado com esses filtros.</li>';
    }
    lista.forEach((p) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      if (estado.selecionado === p.id) b.classList.add('sel');
      const cat = BASE.categorias[p.categoria];
      b.innerHTML = `<span class="dot ${p.status}" aria-hidden="true">${STATUS[p.status].icone}</span>
        <span><span class="nome"></span><span class="meta">${cat ? cat.icone + ' ' : ''}${STATUS[p.status].rotulo}${p.verificado ? '' : ' · posição aproximada'}</span></span>`;
      b.querySelector('.nome').textContent = p.nome;
      b.setAttribute('aria-label', `${p.nome}, ${STATUS[p.status].rotulo}`);
      b.addEventListener('click', () => abrirCartao(p.id, true));
      li.appendChild(b);
      ul.appendChild(li);
    });

    $('contagem-celular').textContent = `· ${lista.length} pontos`;
    ['acessivel', 'atencao', 'barreira'].forEach((s) => {
      const el = $('n-' + s);
      if (el) el.textContent = lista.filter((p) => p.status === s).length;
    });
  }

  /* ------------------------- Interface do Planejador de Rotas ------------------------- */
  function popularControlesRota() {
    // Roteiros sugeridos
    const boxRot = $('lista-roteiros');
    boxRot.innerHTML = '';
    (BASE.roteirosSugeridos || []).forEach((r) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = r.nome;
      btn.addEventListener('click', () => {
        estado.partidaGps = null;
        estado.partidaId = r.partida;
        estado.destinosSelecionados = new Set(r.destinos.filter((id) => estado.pontos.some((p) => p.id === id)));
        popularControlesRota();
        executarCalculoRota(true);
      });
      boxRot.appendChild(btn);
    });

    // Locais visitáveis (destinos: true ou entradas)
    const visitaveis = estado.pontos.filter((p) => p.destino !== false);

    // Select de partida
    const sel = $('sel-partida');
    sel.innerHTML = '';
    if (estado.partidaGps) {
      const optGps = document.createElement('option');
      optGps.value = '__gps__';
      optGps.textContent = '📍 Minha localização atual (GPS)';
      sel.appendChild(optGps);
    }
    visitaveis.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      const cat = BASE.categorias[p.categoria];
      opt.textContent = `${cat ? cat.icone + ' ' : ''}${p.nome}`;
      sel.appendChild(opt);
    });
    sel.value = estado.partidaGps ? '__gps__' : (visitaveis.some((p) => p.id === estado.partidaId) ? estado.partidaId : (visitaveis[0]?.id || ''));

    // Lista de destinos selecionáveis
    const cont = $('destinos-lista');
    cont.innerHTML = '';
    visitaveis.forEach((p) => {
      if (!estado.partidaGps && p.id === sel.value) return; // não listar o próprio ponto de partida
      const label = document.createElement('label');
      label.className = 'destino-item';
      const checked = estado.destinosSelecionados.has(p.id);
      const cat = BASE.categorias[p.categoria];
      const avisoStatus = p.status === 'barreira' ? ' · ✕ Barreira no local' : (p.status === 'atencao' ? ' · ! Atenção' : ' · ✓ Acessível');
      label.innerHTML = `<input type="checkbox" value="${p.id}" ${checked ? 'checked' : ''} />
        <span class="dest-nome"><span class="dest-txt"></span><span class="dest-tag">${cat ? cat.icone + ' ' + cat.rotulo : ''}${avisoStatus}</span></span>`;
      label.querySelector('.dest-txt').textContent = p.nome;
      label.querySelector('input').addEventListener('change', (e) => {
        if (e.target.checked) estado.destinosSelecionados.add(p.id);
        else estado.destinosSelecionados.delete(p.id);
        $('n-destinos-sel').textContent = estado.destinosSelecionados.size;
      });
      cont.appendChild(label);
    });

    // Remove do Set algum destino que tenha virado ponto de partida ou sido excluído
    [...estado.destinosSelecionados].forEach((id) => {
      if ((!estado.partidaGps && id === sel.value) || !estado.pontos.some((p) => p.id === id)) {
        estado.destinosSelecionados.delete(id);
      }
    });
    $('n-destinos-sel').textContent = estado.destinosSelecionados.size;
  }

  function executarCalculoRota(enquadrar, silencioso) {
    const destinos = [...estado.destinosSelecionados];
    if (!destinos.length) {
      toast('Escolha pelo menos um local que deseja visitar.');
      return;
    }

    const resultado = ROTAS.calcularRota({
      origemId: estado.partidaGps ? null : estado.partidaId,
      origemGps: estado.partidaGps,
      destinoIds: destinos,
      pontos: estado.pontos,
      nosCaminho: BASE.nosCaminho,
      arestas: BASE.arestas,
      perfil: estado.perfil,
      priorizarAcessivel: estado.priorizarAcessivel
    });

    if (!resultado) {
      toast('Não foi possível calcular a rota para os pontos escolhidos.');
      return;
    }

    pararFala();
    estado.rotaCalculada = resultado;
    if (silencioso) {
      estado.etapa = Math.min(estado.etapa, paradasRota().length);
    } else {
      estado.etapa = 0;
      estado.rmModo = 'seguir';
    }
    renderizarResultadoRota(resultado);
    desenharRotaPadrao();
    desenharRotaAtiva();

    if (silencioso) {
      atualizarRotaModal();
    } else {
      abrirRotaModal('seguir');
      definirRmMin(ehCelular()); // no celular, abre recolhido para o mapa continuar visível
    }
    atualizarBtnRota();
    if (enquadrar) requestAnimationFrame(enquadrarRota);
  }

  function recalcularRotaSilencioso() {
    if (!estado.rotaCalculada) return;
    executarCalculoRota(false, true);
  }

  // Encerra a rota atual (não fecha o modal: quem chama decide)
  function limparRota() {
    pararFala();
    pararSeguirGps();
    estado.rotaCalculada = null;
    estado.etapa = 0;
    estado.rmModo = 'planejar';
    desenharRotaAtiva();
    desenharRotaPadrao();
    atualizarRotaModal();
    atualizarBtnRota();
  }

  function criarPassoBtn(p, idx) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'passo-btn';

    const numClasse = p.tipo === 'partida'
      ? 'partida'
      : (p.tipo === 'destino' ? 'destino' : (p.nivel === 'barreira' ? 'barreira' : (p.nivel === 'atencao' ? 'atencao' : '')));
    const numTexto = p.tipo === 'partida' ? 'A' : (p.tipo === 'destino' ? p.ordemDestino : idx);

    btn.innerHTML = `<span class="passo-num ${numClasse}" aria-hidden="true">${numTexto}</span>
      <span class="passo-corpo">
        <span class="passo-titulo"></span>
        <span class="passo-meta"></span>
        <span class="passo-ref"></span>
      </span>`;

    btn.querySelector('.passo-titulo').textContent = p.titulo;
    btn.querySelector('.passo-meta').textContent = p.tipo === 'partida'
      ? (p.detalhe || '')
      : `${p.distancia} m · ${p.piso}`;
    const refEl = btn.querySelector('.passo-ref');
    if (p.referencia) refEl.textContent = `Referência: ${p.referencia}`;
    else refEl.remove();

    if (p.atencao) {
      const alSpan = document.createElement('span');
      alSpan.className = 'passo-alerta' + (p.nivel === 'barreira' ? ' barreira' : '');
      alSpan.textContent = `⚠ ${p.atencao}`;
      btn.querySelector('.passo-corpo').appendChild(alSpan);
    }

    btn.addEventListener('click', () => {
      recolherModalCelular();
      voarPara(p.lat, p.lng, 19);
      if (p.pontoId) abrirCartao(p.pontoId);
    });
    return btn;
  }

  function renderizarResultadoRota(r) {
    const badge = $('rota-badge');
    badge.className = 'selo ' + r.classificacao;
    badge.textContent = r.classificacao === 'acessivel'
      ? '✓ Rota 100% acessível'
      : (r.classificacao === 'atencao' ? '! Rota com pontos de atenção' : '✕ Contém barreira inevitável');

    $('rota-dist').textContent = formatarDist(r.distanciaTotal);
    $('rota-tempo').textContent = `~${r.tempoMin} min`;

    const aviso = $('rota-aviso');
    if (r.classificacao === 'barreira') {
      aviso.className = 'rota-aviso barreira';
      aviso.textContent = estado.priorizarAcessivel
        ? 'A rota evitou barreiras intermediárias, mas um dos destinos escolhidos possui barreira arquitetônica na chegada. Veja os alertas abaixo.'
        : 'Esta rota inclui trechos com barreira. Ative “Evitar barreiras” nas preferências para buscar desvios seguros.';
      aviso.hidden = false;
    } else if (r.classificacao === 'atencao') {
      aviso.className = 'rota-aviso';
      aviso.textContent = 'Trajeto sem barreiras críticas, com pontos de atenção sinalizados para facilitar sua orientação.';
      aviso.hidden = false;
    } else {
      aviso.hidden = true;
    }

    // Lista de pontos de atenção
    const ulAlertas = $('lista-alertas-rota');
    ulAlertas.innerHTML = '';
    if (r.alertas.length) {
      $('bloco-alertas-rota').hidden = false;
      r.alertas.forEach((al) => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `mini-item ${al.tipo === 'barreira' ? 'alerta-barreira' : 'alerta-atencao'}`;
        btn.innerHTML = `<strong></strong><span></span>`;
        btn.querySelector('strong').textContent = al.titulo;
        btn.querySelector('span').textContent = al.texto;
        btn.addEventListener('click', () => {
          recolherModalCelular();
          voarPara(al.lat, al.lng, 19);
          if (al.pontoId) abrirCartao(al.pontoId);
        });
        li.appendChild(btn);
        ulAlertas.appendChild(li);
      });
    } else {
      $('bloco-alertas-rota').hidden = true;
    }

    // Lista de referências de orientação
    const ulRefs = $('lista-refs-rota');
    ulRefs.innerHTML = '';
    if (r.referencias.length) {
      $('bloco-refs-rota').hidden = false;
      r.referencias.forEach((ref) => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mini-item ref-item';
        btn.innerHTML = `<strong>★ </strong><span></span>`;
        btn.querySelector('strong').append(ref.nome);
        btn.querySelector('span').textContent = ref.texto;
        btn.addEventListener('click', () => {
          recolherModalCelular();
          voarPara(ref.lat, ref.lng, 19);
          abrirCartao(ref.id);
        });
        li.appendChild(btn);
        ulRefs.appendChild(li);
      });
    } else {
      $('bloco-refs-rota').hidden = true;
    }

    // Passo a passo completo
    const ol = $('guia-passos');
    ol.innerHTML = '';
    r.passos.forEach((p, idx) => {
      const li = document.createElement('li');
      li.appendChild(criarPassoBtn(p, idx));
      ol.appendChild(li);
    });
  }

  function atualizarTudo() {
    desenharMapa();
    desenharLista();
    popularControlesRota();
  }


  /* ------------------------- Modal de rota: montar e acompanhar no mapa ------------------------- */
  const rm = { el: $('rota-modal') };
  const RAIO_CHEGADA = 25; // metros: chegada automática quando o GPS está ativo
  let watchId = null;
  let camadaSegue = null;

  const apertado = () => window.matchMedia('(max-width: 1200px)').matches;
  const paradasRota = () => (estado.rotaCalculada ? estado.rotaCalculada.passos.filter((p) => p.tipo === 'destino') : []);
  const nomeParada = (p) => p.titulo.replace(/^Destino \d+:\s*/, '');

  function formatarDist(m) {
    return m >= 1000 ? `${(m / 1000).toFixed(2).replace('.', ',')} km` : `${Math.round(m)} m`;
  }

  // distância em metros entre dois pontos {lat,lng}
  function distM(a, b) {
    const R = 6371000, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  // passos[ini..fim] e trechos[ini-1..fim-1] formam a "perna" até a parada `etapa`
  function limitesEtapa(r, etapa) {
    const idxDest = [];
    r.passos.forEach((p, i) => { if (p.tipo === 'destino') idxDest.push(i); });
    if (etapa >= idxDest.length) return null;
    const ini = etapa === 0 ? 1 : idxDest[etapa - 1] + 1;
    const fim = idxDest[etapa];
    return { ini, fim, trechoIni: ini - 1, trechoFim: fim - 1 };
  }

  function definirRmMin(min) {
    estado.rmMin = !!min;
    rm.el.classList.toggle('min', estado.rmMin);
    document.body.classList.toggle('rota-min', estado.rmMin && !rm.el.hidden);
    const b = $('rm-min');
    b.textContent = estado.rmMin ? '▴' : '▾';
    b.setAttribute('aria-expanded', String(!estado.rmMin));
    b.setAttribute('aria-label', estado.rmMin ? 'Expandir painel da rota' : 'Minimizar painel da rota');
  }

  function recolherModalCelular() {
    if (ehCelular()) {
      if (document.body.classList.contains('painel-fechado') === false) fecharPainel();
      if (!rm.el.hidden) definirRmMin(true);
    }
  }

  function abrirRotaModal(modo) {
    estado.rmModo = modo || (estado.rotaCalculada ? 'seguir' : 'planejar');
    if (ehCelular()) fecharPainel();
    if (apertado() && !$('cartao').hidden) fecharCartao();
    const jaAberto = !rm.el.hidden;
    rm.el.hidden = false;
    document.body.classList.add('rota-aberta');
    $('btn-rota').setAttribute('aria-expanded', 'true');
    if (!jaAberto) definirRmMin(false);
    atualizarRotaModal();
    atualizarBtnRota();
    if (!jaAberto || modo) {
      $('rm-titulo').focus({ preventScroll: true });
    }
  }

  function fecharRotaModal() {
    rm.el.hidden = true;
    document.body.classList.remove('rota-aberta', 'rota-min');
    $('btn-rota').setAttribute('aria-expanded', 'false');
    atualizarBtnRota();
    $('btn-rota').focus({ preventScroll: true });
  }

  function atualizarBtnRota() {
    const r = estado.rotaCalculada;
    const n = paradasRota().length;
    $('btn-rota').textContent = r ? '🧭 Rota ativa' : '🧭 Rota';
    const st = $('status-rota-painel');
    if (r) {
      st.hidden = false;
      st.textContent = estado.etapa >= n
        ? `Rota concluída (${n} ${n === 1 ? 'parada' : 'paradas'}).`
        : `Rota ativa: parada ${estado.etapa + 1} de ${n}.`;
      $('btn-abrir-rota').textContent = '🧭 Abrir acompanhamento da rota';
    } else {
      st.hidden = true;
      $('btn-abrir-rota').textContent = '🧭 Abrir rota no mapa';
    }
  }

  // Redesenha o conteúdo do modal conforme o modo (montar / acompanhar) e a parada atual
  function atualizarRotaModal() {
    const r = estado.rotaCalculada;
    const seguindo = estado.rmModo === 'seguir' && !!r;
    $('rm-planejar').hidden = seguindo;
    $('rm-seguir').hidden = !seguindo;
    $('rm-acoes-planejar').hidden = seguindo;
    $('rm-acoes-seguir').hidden = !seguindo;
    $('rm-cancelar-edicao').hidden = seguindo || !r;
    $('btn-tracar-rota').textContent = r ? '🧭 Atualizar rota' : '🧭 Traçar rota acessível';

    if (!seguindo) {
      $('rm-titulo').textContent = r ? 'Editar rota' : 'Montar rota';
      $('rm-sub').textContent = 'Escolha de onde sai e para onde quer ir';
      return;
    }

    const paradas = paradasRota();
    const n = paradas.length;
    const concluida = estado.etapa >= n;
    const barra = $('rm-progresso');
    barra.setAttribute('aria-valuemax', String(n));
    barra.setAttribute('aria-valuenow', String(Math.min(estado.etapa, n)));
    $('rm-progresso-barra').style.width = `${n ? Math.min(estado.etapa, n) / n * 100 : 0}%`;

    $('rm-voltar').hidden = estado.etapa === 0;
    $('rm-ver-trecho').hidden = concluida;
    const ol = $('rm-agora-passos');
    ol.innerHTML = '';

    let anuncio;
    if (concluida) {
      $('rm-titulo').textContent = 'Rota concluída ✓';
      $('rm-sub').textContent = `Você visitou ${n} ${n === 1 ? 'local' : 'locais'}.`;
      $('rm-agora-rotulo').textContent = 'Fim da rota';
      $('rm-agora-nome').textContent = 'Você chegou a todos os destinos. Bom passeio!';
      $('rm-proxima').textContent = '↻ Refazer rota';
      anuncio = 'Rota concluída.';
    } else {
      const alvo = paradas[estado.etapa];
      $('rm-titulo').textContent = `Parada ${estado.etapa + 1} de ${n}`;
      $('rm-sub').textContent = nomeParada(alvo);
      $('rm-agora-rotulo').textContent = estado.etapa === 0 ? 'Primeiro trecho' : `Trecho até a parada ${estado.etapa + 1}`;
      $('rm-agora-nome').textContent = nomeParada(alvo);
      $('rm-proxima').textContent = estado.etapa === n - 1 ? '🏁 Cheguei ao final' : '✓ Cheguei';
      const leg = limitesEtapa(r, estado.etapa);
      for (let i = leg.ini; i <= leg.fim; i++) {
        const li = document.createElement('li');
        li.appendChild(criarPassoBtn(r.passos[i], i));
        ol.appendChild(li);
      }
      anuncio = `Parada ${estado.etapa + 1} de ${n}: ${nomeParada(alvo)}.`;
    }
    $('rm-live').textContent = anuncio;
    atualizarFaltam();
  }

  // "Faltam ~N m" quando o GPS está ativo (distância em linha reta até a parada atual)
  function atualizarFaltam() {
    const el = $('rm-agora-faltam');
    const alvo = paradasRota()[estado.etapa];
    if (estado.seguirGps && estado.posGps && alvo) {
      const d = distM(estado.posGps, alvo);
      el.textContent = `📡 Faltam ~${formatarDist(d)} em linha reta`;
      el.hidden = false;
      $('rm-sub').textContent = `${nomeParada(alvo)} · ~${formatarDist(d)}`;
    } else {
      el.hidden = true;
    }
  }

  function avancarEtapa() {
    const n = paradasRota().length;
    if (!estado.rotaCalculada) return;
    if (estado.etapa >= n) {           // já concluída: recomeça
      estado.etapa = 0;
    } else {
      estado.etapa++;
    }
    pararFala();
    desenharRotaAtiva();
    atualizarRotaModal();
    atualizarBtnRota();
    requestAnimationFrame(() => (estado.etapa >= n ? enquadrarRota() : enquadrarEtapa()));
    if (estado.etapa >= n) toast('Rota concluída!');
  }

  function voltarEtapa() {
    if (estado.etapa === 0) return;
    estado.etapa--;
    desenharRotaAtiva();
    atualizarRotaModal();
    atualizarBtnRota();
    requestAnimationFrame(enquadrarEtapa);
  }

  /* ---- Seguir por GPS (opcional): mostra sua posição, "faltam N m" e avança ao chegar ---- */
  function sincronizarBotaoGps() {
    const b = $('rm-gps');
    b.setAttribute('aria-pressed', String(estado.seguirGps));
    b.textContent = estado.seguirGps ? '📡 Parar GPS' : '📡 Seguir por GPS';
  }

  function iniciarSeguirGps() {
    if (!navigator.geolocation) { toast('GPS indisponível neste aparelho.'); return; }
    if (watchId !== null) return;
    estado.seguirGps = true;
    sincronizarBotaoGps();
    toast('Procurando sua localização…');
    watchId = navigator.geolocation.watchPosition(onPosicaoGps, (err) => {
      if (err && err.code === 1) {
        pararSeguirGps();
        toast('Permissão de localização negada. Ative o GPS ou use “Cheguei”.');
      } else {
        toast('Sinal de GPS fraco. Você pode continuar com “Cheguei”.');
      }
    }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 });
  }

  function pararSeguirGps() {
    if (watchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
    watchId = null;
    estado.seguirGps = false;
    estado.posGps = null;
    if (camadaSegue && mapa) { mapa.removeLayer(camadaSegue); camadaSegue = null; }
    sincronizarBotaoGps();
    if (estado.rotaCalculada && estado.rmModo === 'seguir') atualizarRotaModal();
  }

  function onPosicaoGps(pos) {
    const { latitude: lat, longitude: lng, accuracy: prec } = pos.coords;
    estado.posGps = { lat, lng, prec };
    if (mapa) {
      if (camadaSegue) mapa.removeLayer(camadaSegue);
      camadaSegue = L.layerGroup([
        L.circle([lat, lng], { radius: prec, color: '#2563eb', weight: 1, fillOpacity: .12, interactive: false }),
        L.circleMarker([lat, lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }).bindTooltip('Você está aqui')
      ]).addTo(mapa);
      if (!mapa.getBounds().pad(-0.2).contains([lat, lng])) mapa.panTo([lat, lng], { animate: !movimentoReduzido() });
    }
    const alvo = paradasRota()[estado.etapa];
    if (alvo && prec <= 50 && distM(estado.posGps, alvo) <= RAIO_CHEGADA) {
      toast(`Você chegou: ${nomeParada(alvo)}`);
      avancarEtapa();
      return;
    }
    atualizarFaltam();
  }

  // ----- eventos do modal -----
  $('btn-abrir-rota').addEventListener('click', () => abrirRotaModal());
  $('btn-rota').addEventListener('click', () => {
    if (rm.el.hidden) abrirRotaModal();
    else { definirRmMin(false); $('rm-titulo').focus({ preventScroll: true }); }
  });
  $('rm-fechar').addEventListener('click', fecharRotaModal);
  $('rm-min').addEventListener('click', () => definirRmMin(!estado.rmMin));
  $('rm-proxima').addEventListener('click', avancarEtapa);
  $('rm-voltar').addEventListener('click', voltarEtapa);
  $('rm-ver-trecho').addEventListener('click', () => { recolherModalCelular(); requestAnimationFrame(enquadrarEtapa); });
  $('btn-enquadrar-rota').addEventListener('click', () => { recolherModalCelular(); requestAnimationFrame(enquadrarRota); });
  $('rm-gps').addEventListener('click', () => (estado.seguirGps ? pararSeguirGps() : iniciarSeguirGps()));
  $('rm-editar').addEventListener('click', () => {
    estado.rmModo = 'planejar';
    popularControlesRota();
    atualizarRotaModal();
    definirRmMin(false);
    $('rm-titulo').focus({ preventScroll: true });
  });
  $('rm-cancelar-edicao').addEventListener('click', () => {
    estado.rmModo = 'seguir';
    atualizarRotaModal();
  });
  $('rm-encerrar').addEventListener('click', () => {
    limparRota();
    fecharRotaModal();
    toast('Rota encerrada');
  });

  // mantém o botão de ações do mapa acima da folha recolhida (celular)
  if ('ResizeObserver' in window) {
    const areaMapa = document.documentElement;
    new ResizeObserver(() => {
      areaMapa.style.setProperty('--rm-altura', rm.el.hidden ? '0px' : `${rm.el.offsetHeight}px`);
    }).observe(rm.el);
  }

  /* ------------------------- Abas ------------------------- */
  function ativarAba(nome) {
    estado.aba = nome;
    const ehExplorar = nome === 'explorar';
    $('aba-explorar').classList.toggle('ativa', ehExplorar);
    $('aba-explorar').setAttribute('aria-selected', String(ehExplorar));
    $('painel-explorar').hidden = !ehExplorar;

    $('aba-rotas').classList.toggle('ativa', !ehExplorar);
    $('aba-rotas').setAttribute('aria-selected', String(!ehExplorar));
    $('painel-rotas').hidden = ehExplorar;
  }

  $('aba-explorar').addEventListener('click', () => ativarAba('explorar'));
  $('aba-rotas').addEventListener('click', () => ativarAba('rotas'));

  /* ------------------------- Cartão de detalhes ------------------------- */
  function abrirCartao(id, voar) {
    const p = estado.pontos.find((x) => x.id === id);
    if (!p) return;
    pararFala();
    if ($('cartao').hidden) focoAntesCartao = document.activeElement;
    const anterior = estado.selecionado;
    estado.selecionado = id;

    const selo = $('cartao-selo');
    selo.className = 'selo ' + p.status;
    selo.textContent = `${STATUS[p.status].icone} ${STATUS[p.status].rotulo}`;
    const cat = BASE.categorias[p.categoria];
    $('cartao-cat').textContent = cat ? `${cat.icone} ${cat.rotulo}` : '';
    $('cartao-titulo').textContent = p.nome;
    $('cartao-nbr').textContent = p.nbr || 'ABNT NBR 9050:2020';
    $('cartao-desc').textContent = p.descricao;
    $('cartao-aprox').hidden = !!p.verificado;

    if (p.referencia) {
      $('cartao-ref').textContent = p.referencia;
      $('cartao-ref-wrap').hidden = false;
    } else {
      $('cartao-ref-wrap').hidden = true;
    }

    if ($('cartao-perfis')) $('cartao-perfis').textContent = (p.perfis || []).map((k) => PERFIS[k]).filter(Boolean).join(', ') || '—';
    mostrarFoto(p.foto);
    $('btn-excluir').hidden = !String(p.id).startsWith('u_');

    $('cartao').hidden = false;
    document.body.classList.add('cartao-aberto');
    if (ehCelular()) fecharPainel();

    [anterior, id].forEach((k) => {
      const m = marcadores.get(k);
      const pt = estado.pontos.find((x) => x.id === k);
      if (m && pt) m.setIcon(iconePino(pt));
    });
    if (mapa && (voar || ehCelular())) voarPara(p.lat, p.lng, Math.max(mapa.getZoom(), 18));
    desenharLista();
    $('cartao-titulo').setAttribute('tabindex', '-1');
    $('cartao-titulo').focus({ preventScroll: true });
  }

  function voarPara(lat, lng, zoom) {
    if (!mapa) return;
    const alvo = L.latLng(lat, lng);
    const dur = movimentoReduzido() ? 0 : 0.6;
    if (ehCelular()) {
      requestAnimationFrame(() => {
        const rmVisivel = !rm.el.hidden && getComputedStyle(rm.el).display !== 'none';
        const altura = !$('cartao').hidden ? $('cartao').offsetHeight : (rmVisivel ? rm.el.offsetHeight : 0);
        const pt = mapa.project(alvo, zoom).add([0, altura / 2]);
        mapa.flyTo(mapa.unproject(pt, zoom), zoom, { duration: dur, animate: dur > 0 });
      });
    } else {
      mapa.flyTo(alvo, zoom, { duration: dur, animate: dur > 0 });
    }
  }

  (function configurarArrasteCartao() {
    let y0 = null;
    const c = $('cartao');
    c.addEventListener('touchstart', (e) => { y0 = c.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    c.addEventListener('touchend', (e) => {
      if (y0 !== null && e.changedTouches[0].clientY - y0 > 70) fecharCartao();
      y0 = null;
    });
  })();

  function fecharCartao() {
    pararFala();
    const id = estado.selecionado;
    estado.selecionado = null;
    $('cartao').hidden = true;
    document.body.classList.remove('cartao-aberto');
    const m = marcadores.get(id);
    const p = estado.pontos.find((x) => x.id === id);
    if (m && p) m.setIcon(iconePino(p));
    desenharLista();
    if (focoAntesCartao && typeof focoAntesCartao.focus === 'function' && document.contains(focoAntesCartao)) {
      focoAntesCartao.focus({ preventScroll: true });
    }
    focoAntesCartao = null;
  }

  function mostrarFoto(url) {
    const fig = $('cartao-foto');
    if (url) {
      fig.querySelector('img').src = url;
      fig.querySelector('img').alt = 'Foto do local: ' + $('cartao-titulo').textContent;
      fig.hidden = false;
    } else {
      fig.hidden = true;
      fig.querySelector('img').src = '';
    }
  }

  function lerFoto(arquivo) {
    return new Promise((ok, erro) => {
      const leitor = new FileReader();
      leitor.onerror = () => erro(new Error('Falha ao ler a imagem.'));
      leitor.onload = () => {
        const img = new Image();
        img.onerror = () => ok(leitor.result);
        img.onload = () => {
          const max = 900, k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * k);
          c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          ok(c.toDataURL('image/jpeg', .75));
        };
        img.src = leitor.result;
      };
      leitor.readAsDataURL(arquivo);
    });
  }

  $('btn-fechar-cartao').addEventListener('click', fecharCartao);

  $('btn-ir-ate').addEventListener('click', () => {
    const p = estado.pontos.find((x) => x.id === estado.selecionado);
    if (!p) return;
    if (!estado.partidaGps && estado.partidaId === p.id) {
      // Se o destino for igual à partida, ajusta partida para Entrada Principal ou Entrada Sul
      estado.partidaId = p.id === 'p1' ? 'p15' : 'p1';
    }
    estado.destinosSelecionados = new Set([p.id]);
    popularControlesRota();
    fecharCartao();
    executarCalculoRota(true);
  });

  $('inp-foto').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    const p = estado.pontos.find((x) => x.id === estado.selecionado);
    e.target.value = '';
    if (!f || !p) return;
    try {
      const anterior = p.foto;
      p.foto = await lerFoto(f);
      if (salvarDados()) {
        mostrarFoto(p.foto);
        toast('Foto adicionada');
      } else {
        p.foto = anterior;
      }
    } catch (_) {
      toast('Não foi possível processar a foto.');
    }
  });

  $('btn-remover-foto').addEventListener('click', () => {
    const p = estado.pontos.find((x) => x.id === estado.selecionado);
    if (!p || !confirm('Remover a foto deste ponto?')) return;
    p.foto = null;
    salvarDados();
    mostrarFoto(null);
    toast('Foto removida');
  });

  $('btn-editar').addEventListener('click', () => {
    const p = estado.pontos.find((x) => x.id === estado.selecionado);
    if (p) abrirModalEditar(p);
  });

  $('btn-como-chegar').addEventListener('click', () => {
    const p = estado.pontos.find((x) => x.id === estado.selecionado);
    if (p) window.open(`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=walking`, '_blank', 'noopener');
  });

  $('btn-excluir').addEventListener('click', () => {
    const p = estado.pontos.find((x) => x.id === estado.selecionado);
    if (!p || !confirm(`Excluir o ponto “${p.nome}”?`)) return;
    estado.pontos = estado.pontos.filter((x) => x.id !== p.id);
    estado.destinosSelecionados.delete(p.id);
    salvarDados();
    fecharCartao();
    atualizarTudo();
    if (estado.rotaCalculada) limparRota();
    toast('Ponto excluído');
  });

  /* ------------------------- Voz (Web Speech API) ------------------------- */
  let botaoFalando = null;

  function falar(texto, botao) {
    if (!('speechSynthesis' in window)) { toast('Este navegador não lê textos em voz alta.'); return; }
    const mesmoBotao = botaoFalando && botaoFalando === botao;
    pararFala();
    if (mesmoBotao) return;

    const u = new SpeechSynthesisUtterance(texto);
    u.lang = 'pt-BR';
    u.onend = u.onerror = pararFala;
    botaoFalando = botao || null;
    if (botao) {
      botao.dataset.txt = botao.textContent;
      botao.textContent = '■ Parar';
      botao.setAttribute('aria-pressed', 'true');
    }
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  function pararFala() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (botaoFalando) {
      if (botaoFalando.dataset.txt) {
        botaoFalando.textContent = botaoFalando.dataset.txt;
        delete botaoFalando.dataset.txt;
      }
      botaoFalando.removeAttribute('aria-pressed');
      botaoFalando = null;
    }
  }

  $('btn-falar').addEventListener('click', (e) => {
    const p = estado.pontos.find((x) => x.id === estado.selecionado);
    if (!p) return;
    const refTxt = p.referencia ? ` Referência: ${p.referencia}.` : '';
    falar(`${p.nome}. Situação: ${STATUS[p.status].rotulo}. ${p.descricao}.${refTxt} Impacta: ${(p.perfis || []).map((k) => PERFIS[k]).join(', ')}.`, e.currentTarget);
  });

  $('btn-resumo').addEventListener('click', (e) => {
    const v = visiveis();
    const n = (s) => v.filter((p) => p.status === s).length;
    const barreiras = v.filter((p) => p.status === 'barreira').map((p) => p.nome).join('; ');
    falar(`Parque da Jaqueira. ${v.length} pontos no mapa: ${n('acessivel')} acessíveis, ${n('atencao')} de atenção e ${n('barreira')} barreiras.` +
      (barreiras ? ` Barreiras: ${barreiras}.` : ''), e.currentTarget);
  });

  $('btn-ouvir-rota').addEventListener('click', (e) => {
    if (!estado.rotaCalculada) return;
    falar(estado.rotaCalculada.resumoVoz, e.currentTarget);
  });

  /* ------------------------- Modal: Novo / Editar Ponto ------------------------- */
  function iniciarSelecao() {
    fecharCartao();
    if (ehCelular()) fecharPainel();
    estado.selecionando = true;
    document.body.classList.add('selecionando');
    $('banner-selecao').hidden = false;
  }

  function cancelarSelecao() {
    estado.selecionando = false;
    document.body.classList.remove('selecionando');
    $('banner-selecao').hidden = true;
  }

  function abrirModalBase() {
    focoAntesModal = document.activeElement;
    $('app-layout').setAttribute('inert', '');
    $('modal').hidden = false;
    $('f-nome').focus();
  }

  function abrirModalNovo(lat, lng) {
    cancelarSelecao();
    estado.editandoPontoId = null;
    $('form-ponto').reset();
    $('modal-titulo').textContent = 'Novo ponto';
    $('form-ponto').dataset.lat = lat;
    $('form-ponto').dataset.lng = lng;
    $('form-coords').textContent = `Local: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    $('f-destino').checked = false;
    abrirModalBase();
  }

  function abrirModalEditar(p) {
    estado.editandoPontoId = p.id;
    $('form-ponto').reset();
    $('modal-titulo').textContent = 'Editar ponto';
    $('form-ponto').dataset.lat = p.lat;
    $('form-ponto').dataset.lng = p.lng;
    $('form-coords').textContent = `Local: ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;
    $('f-nome').value = p.nome || '';
    $('f-categoria').value = p.categoria || 'circulacao';
    const radio = $('form-ponto').querySelector(`input[name="f-status"][value="${p.status}"]`);
    if (radio) radio.checked = true;
    $('form-ponto').querySelectorAll('input[name="f-perfis"]').forEach((cb) => {
      cb.checked = (p.perfis || []).includes(cb.value);
    });
    const selNbr = $('f-nbr');
    const existeOpt = [...selNbr.options].some((o) => o.value === p.nbr);
    if (!existeOpt && p.nbr) {
      const opt = document.createElement('option');
      opt.value = p.nbr; opt.textContent = p.nbr;
      selNbr.appendChild(opt);
    }
    selNbr.value = p.nbr || selNbr.options[0].value;
    $('f-desc').value = p.descricao || '';
    $('f-ref').value = p.referencia || '';
    $('f-destino').checked = p.destino !== false;
    abrirModalBase();
  }

  function fecharModal() {
    $('modal').hidden = true;
    $('app-layout').removeAttribute('inert');
    estado.editandoPontoId = null;
    if (focoAntesModal && typeof focoAntesModal.focus === 'function' && document.contains(focoAntesModal)) {
      focoAntesModal.focus();
    }
    focoAntesModal = null;
  }

  $('btn-reportar').addEventListener('click', iniciarSelecao);
  $('btn-cancelar-selecao').addEventListener('click', cancelarSelecao);
  $('btn-gps-aqui').addEventListener('click', () => obterPosicao((lat, lng) => abrirModalNovo(lat, lng)));
  $('btn-fechar-modal').addEventListener('click', fecharModal);
  $('btn-cancelar-modal').addEventListener('click', fecharModal);

  $('form-ponto').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const arq = $('f-foto').files[0];
    let novaFoto = null;
    if (arq) {
      try { novaFoto = await lerFoto(arq); }
      catch (_) { toast('Não foi possível ler a imagem anexada.'); return; }
    }

    const dadosForm = {
      nome: $('f-nome').value.trim(),
      categoria: $('f-categoria').value,
      status: f.querySelector('input[name="f-status"]:checked').value,
      perfis: [...f.querySelectorAll('input[name="f-perfis"]:checked')].map((x) => x.value),
      nbr: $('f-nbr').value,
      descricao: $('f-desc').value.trim(),
      referencia: $('f-ref').value.trim(),
      destino: $('f-destino').checked
    };
    if (!dadosForm.perfis.length) dadosForm.perfis = ['cadeirante', 'baixa-visao', 'idoso'];

    const eraEdicao = !!estado.editandoPontoId;
    let pontoAlvo = null;
    if (eraEdicao) {
      pontoAlvo = estado.pontos.find((x) => x.id === estado.editandoPontoId);
      if (!pontoAlvo) return;
      Object.assign(pontoAlvo, dadosForm);
      if (novaFoto) pontoAlvo.foto = novaFoto;
      pontoAlvo.verificado = true;
    } else {
      pontoAlvo = {
        id: 'u_' + Date.now(),
        lat: +(+f.dataset.lat).toFixed(6),
        lng: +(+f.dataset.lng).toFixed(6),
        verificado: true,
        foto: novaFoto,
        ...dadosForm
      };
      estado.pontos.push(pontoAlvo);
    }

    // Garante que o ponto salvo fique visível nos filtros ativos
    estado.status.add(pontoAlvo.status);
    sincronizarChipsStatus();
    if (estado.perfil !== 'todos' && !pontoAlvo.perfis.includes(estado.perfil)) {
      definirPerfil('todos');
    }

    salvarDados();
    fecharModal();
    f.reset();
    atualizarTudo();
    if (estado.rotaCalculada) recalcularRotaSilencioso();
    abrirCartao(pontoAlvo.id, true);
    toast(eraEdicao ? 'Ponto atualizado' : 'Ponto salvo no mapa');
  });

  /* ------------------------- Geolocalização e Centralizar ------------------------- */
  function obterPosicao(cb) {
    if (!navigator.geolocation) { toast('GPS indisponível neste aparelho.'); return; }
    toast('Obtendo sua localização…');
    navigator.geolocation.getCurrentPosition(
      (pos) => cb(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
      () => toast('Não foi possível obter a localização (permissão negada ou sem HTTPS).'),
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }

  $('btn-localizar').addEventListener('click', () => obterPosicao((lat, lng, prec) => {
    if (!mapa) return;
    if (marcadorGps) mapa.removeLayer(marcadorGps);
    marcadorGps = L.layerGroup([
      L.circle([lat, lng], { radius: prec, color: '#2563eb', weight: 1, fillOpacity: .12 }),
      L.circleMarker([lat, lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }).bindTooltip('Você está aqui')
    ]).addTo(mapa);
    mapa.flyTo([lat, lng], 18, { animate: !movimentoReduzido() });
  }));

  $('btn-centralizar').addEventListener('click', () => {
    if (mapa) mapa.flyTo(BASE.centro, BASE.zoomInicial, { animate: !movimentoReduzido() });
  });

  /* ------------------------- Controles da Aba Rotas ------------------------- */
  $('sel-partida').addEventListener('change', (e) => {
    if (e.target.value === '__gps__') return;
    estado.partidaGps = null;
    estado.partidaId = e.target.value;
    popularControlesRota();
  });

  $('btn-partida-gps').addEventListener('click', () => {
    obterPosicao((lat, lng) => {
      estado.partidaGps = { lat, lng };
      popularControlesRota();
      toast('Partida definida pela sua localização. Toque em “Traçar rota”.');
    });
  });

  $('btn-limpar-destinos').addEventListener('click', () => {
    estado.destinosSelecionados.clear();
    popularControlesRota();
    if (estado.rotaCalculada) limparRota();
  });

  $('chk-priorizar-acessivel').addEventListener('change', (e) => {
    estado.priorizarAcessivel = e.target.checked;
    if (estado.rotaCalculada && estado.rmModo === 'seguir') recalcularRotaSilencioso();
  });

  $('chk-mostrar-refs').addEventListener('change', (e) => {
    estado.mostrarRefsRota = e.target.checked;
    desenharRotaAtiva();
  });

  $('btn-tracar-rota').addEventListener('click', () => executarCalculoRota(true));

  /* ------------------------- Filtros & Busca ------------------------- */
  function definirPerfil(perfil) {
    estado.perfil = perfil;
    document.querySelectorAll('[data-perfil]').forEach((x) => {
      const on = x.dataset.perfil === perfil;
      x.classList.toggle('ativo', on);
      x.setAttribute('aria-pressed', String(on));
    });
    atualizarTudo();
    if (estado.rotaCalculada) recalcularRotaSilencioso();
  }

  document.querySelectorAll('[data-perfil]').forEach((b) =>
    b.addEventListener('click', () => definirPerfil(b.dataset.perfil))
  );

  function sincronizarChipsStatus() {
    document.querySelectorAll('[data-status]').forEach((x) => {
      const on = estado.status.has(x.dataset.status);
      x.classList.toggle('ativo', on);
      x.setAttribute('aria-pressed', String(on));
    });
  }

  document.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', () => {
    const s = b.dataset.status;
    estado.status.has(s) ? estado.status.delete(s) : estado.status.add(s);
    sincronizarChipsStatus();
    desenharMapa();
    desenharLista();
  }));

  $('inp-busca').addEventListener('input', (e) => {
    estado.busca = e.target.value;
    desenharMapa();
    desenharLista();
  });

  $('chk-rota').addEventListener('change', (e) => {
    estado.mostrarRotaPadrao = e.target.checked;
    desenharRotaPadrao();
  });

  $('chk-edicao').addEventListener('change', (e) => {
    estado.editando = e.target.checked;
    document.body.classList.toggle('editando', estado.editando);
    desenharMapa();
    toast(estado.editando ? 'Modo levantamento: arraste os pinos para a posição real' : 'Modo levantamento desligado');
  });

  /* ------------------------- Exportar / Importar (com Mesclagem) ------------------------- */
  function baixarArquivo(conteudo, nome, tipo) {
    const blob = new Blob([conteudo], { type: tipo });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nome;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  $('btn-exportar').addEventListener('click', () => {
    const dados = {
      geradoEm: new Date().toISOString(),
      local: 'Parque da Jaqueira, Recife/PE',
      rotaAcessivel: estado.rotaPadrao,
      pontos: estado.pontos
    };
    baixarArquivo(JSON.stringify(dados, null, 2), 'jaqueira-acessivel-dados.json', 'application/json');
  });

  $('btn-exportar-js').addEventListener('click', () => {
    const obj = {
      centro: BASE.centro,
      zoomInicial: BASE.zoomInicial,
      categorias: BASE.categorias,
      pontos: estado.pontos,
      nosCaminho: BASE.nosCaminho,
      arestas: BASE.arestas,
      rotaAcessivel: estado.rotaPadrao,
      roteirosSugeridos: BASE.roteirosSugeridos
    };
    const conteudo = `/* Gerado pelo Jaqueira Acessível em ${new Date().toLocaleString('pt-BR')} */\nwindow.JAQUEIRA = ${JSON.stringify(obj, null, 2)};\n`;
    baixarArquivo(conteudo, 'dados.js', 'application/javascript');
    toast('Arquivo dados.js pronto para substituir js/dados.js');
  });

  $('inp-importar').addEventListener('change', (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    f.text().then((t) => {
      const d = JSON.parse(t);
      const pts = Array.isArray(d) ? d : d.pontos;
      if (!Array.isArray(pts) || !pts.every((p) => p.id && typeof p.lat === 'number' && typeof p.lng === 'number' && STATUS[p.status])) {
        throw new Error();
      }
      const mesclar = confirm(
        `Arquivo válido com ${pts.length} pontos.\n\nClique OK para MESCLAR com os pontos atuais (ideal para juntar levantamentos do grupo).\nClique Cancelar para SUBSTITUIR todos os pontos atuais.`
      );

      if (mesclar) {
        const porId = new Map(estado.pontos.map((p) => [p.id, p]));
        let novos = 0, atualizados = 0;
        pts.forEach((p) => {
          const existente = porId.get(p.id);
          if (!existente) {
            porId.set(p.id, p);
            novos++;
          } else if (p.verificado || !existente.verificado) {
            porId.set(p.id, { ...existente, ...p, foto: p.foto || existente.foto });
            atualizados++;
          }
        });
        estado.pontos = [...porId.values()];
        toast(`Mesclado: ${novos} novos e ${atualizados} atualizados`);
      } else {
        estado.pontos = pts;
        if (Array.isArray(d.rotaAcessivel)) estado.rotaPadrao = d.rotaAcessivel;
        toast(`${pts.length} pontos importados`);
      }

      salvarDados();
      fecharCartao();
      atualizarTudo();
      if (estado.rotaCalculada) recalcularRotaSilencioso();
    }).catch(() => toast('Arquivo JSON inválido.'));
  });

  $('btn-restaurar').addEventListener('click', () => {
    if (!confirm('Apagar as alterações feitas neste navegador e voltar aos dados originais?')) return;
    estado.pontos = copiaBase();
    estado.rotaPadrao = BASE.rotaAcessivel.slice();
    salvarDados();
    fecharCartao();
    limparRota();
    atualizarTudo();
    if (mapa) mapa.flyTo(BASE.centro, BASE.zoomInicial, { animate: !movimentoReduzido() });
    toast('Dados originais restaurados');
  });

  /* ------------------------- Acessibilidade da interface ------------------------- */
  function aplicarContraste(ativo, salvar = true) {
    estado.contraste = ativo;
    document.body.classList.toggle('alto-contraste', ativo);
    $('btn-contraste').setAttribute('aria-pressed', String(ativo));
    if (salvar) salvarPreferencias();
  }

  function aplicarFonte(valor, salvar = true) {
    estado.fonte = Math.min(135, Math.max(85, valor));
    document.documentElement.style.fontSize = estado.fonte + '%';
    $('fonte-valor').textContent = estado.fonte + '%';
    if (salvar) salvarPreferencias();
  }

  $('btn-a11y').addEventListener('click', () => {
    const pop = $('a11y-pop');
    pop.hidden = !pop.hidden;
    $('btn-a11y').setAttribute('aria-expanded', String(!pop.hidden));
  });
  $('btn-contraste').addEventListener('click', () => aplicarContraste(!estado.contraste));
  $('btn-fonte-mais').addEventListener('click', () => aplicarFonte(estado.fonte + 10));
  $('btn-fonte-menos').addEventListener('click', () => aplicarFonte(estado.fonte - 10));

  /* ------------------------- Painel (celular) ------------------------- */
  function fecharPainel() {
    document.body.classList.add('painel-fechado');
    $('fundo-painel').hidden = true;
    $('btn-painel').setAttribute('aria-expanded', 'false');
    setTimeout(() => mapa && mapa.invalidateSize(), 250);
  }

  function abrirPainel() {
    document.body.classList.remove('painel-fechado');
    if (ehCelular()) { $('fundo-painel').hidden = false; $('btn-fechar-painel').focus(); }
    $('btn-painel').setAttribute('aria-expanded', 'true');
  }

  $('btn-painel').addEventListener('click', () =>
    document.body.classList.contains('painel-fechado') ? abrirPainel() : fecharPainel()
  );
  $('btn-fechar-painel').addEventListener('click', () => { fecharPainel(); $('btn-painel').focus(); });
  $('fundo-painel').addEventListener('click', fecharPainel);
  if (ehCelular()) fecharPainel();

  window.matchMedia('(max-width: 800px)').addEventListener('change', (e) => {
    if (e.matches) fecharPainel();
    else { document.body.classList.remove('painel-fechado'); $('fundo-painel').hidden = true; }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('modal').hidden) fecharModal();
    else if (ehCelular() && !document.body.classList.contains('painel-fechado')) fecharPainel();
    else if (estado.selecionando) cancelarSelecao();
    else if (!$('cartao').hidden) fecharCartao();
    else if (!rm.el.hidden && rm.el.contains(document.activeElement)) fecharRotaModal();
    else if (!$('a11y-pop').hidden) {
      $('a11y-pop').hidden = true;
      $('btn-a11y').setAttribute('aria-expanded', 'false');
    }
  });

  /* ------------------------- Toast ------------------------- */
  let tToast;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(tToast);
    tToast = setTimeout(() => { t.hidden = true; }, 3000);
  }

  /* ------------------------- Início ------------------------- */
  carregarPreferencias();
  iniciarMapa();
  atualizarTudo();
  atualizarRotaModal();
})();
