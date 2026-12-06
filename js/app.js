/* =========================================================================
   Jaqueira Acessível — lógica do aplicativo
   Mapa real (OpenStreetMap / satélite Esri) com Leaflet 1.9.4
   ========================================================================= */
(function () {
  'use strict';

  const CHAVE = 'jaqueira_acessivel_v3';
  const BASE = window.JAQUEIRA;
  const $ = (id) => document.getElementById(id);

  const STATUS = {
    acessivel: { rotulo: 'Acessível', icone: '✓' },
    atencao:   { rotulo: 'Atenção',   icone: '!' },
    barreira:  { rotulo: 'Barreira',  icone: '✕' }
  };
  const PERFIS = { cadeirante: 'cadeira de rodas', 'baixa-visao': 'baixa visão', idoso: 'pessoa idosa' };
  const ehCelular = () => window.matchMedia('(max-width: 800px)').matches;
  const toque = window.matchMedia('(pointer: coarse)').matches;
  const TAM_PINO = toque ? 42 : 34; // pino maior em telas de toque

  /* ------------------------- Estado ------------------------- */
  const estado = {
    pontos: carregar(),
    rota: BASE.rotaAcessivel.slice(),
    perfil: 'todos',
    status: new Set(['acessivel', 'atencao', 'barreira']),
    mostrarRota: true,
    editando: false,
    selecionando: false,
    selecionado: null,
    fonte: 100
  };

  function copiaBase() { return JSON.parse(JSON.stringify(BASE.pontos)); }

  function carregar() {
    try {
      const bruto = localStorage.getItem(CHAVE);
      if (bruto) {
        const p = JSON.parse(bruto);
        if (Array.isArray(p) && p.length) return p;
      }
    } catch (e) { /* armazenamento indisponível */ }
    return copiaBase();
  }

  function salvar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado.pontos)); }
    catch (e) { toast('Não foi possível salvar no navegador (memória cheia?). Exporte os dados.'); }
  }

  function visiveis() {
    return estado.pontos.filter((p) =>
      estado.status.has(p.status) &&
      (estado.perfil === 'todos' || (p.perfis || []).includes(estado.perfil)));
  }

  /* ------------------------- Mapa ------------------------- */
  let mapa = null, camadaPinos = null, camadaRota = null, marcadorGps = null;
  const marcadores = new Map();

  function iniciarMapa() {
    if (typeof L === 'undefined') { $('aviso-mapa').hidden = false; return; }

    mapa = L.map('map', { zoomControl: false, maxZoom: 20 }).setView(BASE.centro, BASE.zoomInicial);
    L.control.zoom({ position: 'bottomleft' }).addTo(mapa);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(mapa);

    // Camadas reais — todas do mesmo servidor da Esri (o mesmo do satélite),
    // que funciona sem chave de API e também abrindo o arquivo direto do computador.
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

    camadaRota = L.layerGroup().addTo(mapa);
    camadaPinos = L.layerGroup().addTo(mapa);

    mapa.on('click', (e) => {
      if (estado.selecionando) abrirModal(e.latlng.lat, e.latlng.lng);
    });

    setTimeout(() => mapa.invalidateSize(), 200);
    window.addEventListener('resize', () => mapa.invalidateSize());
  }

  function iconePino(p) {
    const s = STATUS[p.status];
    const classes = ['pino', p.status, p.verificado ? '' : 'aprox', estado.selecionado === p.id ? 'sel' : ''].join(' ');
    return L.divIcon({
      className: 'pino-wrap',
      html: `<div class="${classes}" style="width:${TAM_PINO}px;height:${TAM_PINO}px"><span>${s.icone}</span></div>`,
      iconSize: [TAM_PINO, TAM_PINO], iconAnchor: [TAM_PINO / 2, Math.round(TAM_PINO * 1.2)]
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
      m.on('drag', () => { const ll = m.getLatLng(); p.lat = ll.lat; p.lng = ll.lng; desenharRota(); });
      m.on('dragend', () => {
        const ll = m.getLatLng();
        p.lat = +ll.lat.toFixed(6); p.lng = +ll.lng.toFixed(6); p.verificado = true;
        m.setIcon(iconePino(p));
        salvar(); desenharLista();
        toast(`Posição de “${p.nome}” atualizada`);
      });
      camadaPinos.addLayer(m);
      marcadores.set(p.id, m);
    });
    desenharRota();
  }

  function desenharRota() {
    if (!mapa) return;
    camadaRota.clearLayers();
    if (!estado.mostrarRota) return;
    const coords = estado.rota
      .map((id) => estado.pontos.find((p) => p.id === id))
      .filter(Boolean)
      .map((p) => [p.lat, p.lng]);
    if (coords.length < 2) return;
    // contorno branco + linha verde tracejada (boa leitura sobre satélite)
    L.polyline(coords, { color: '#fff', weight: 9, opacity: .85, lineJoin: 'round', interactive: false }).addTo(camadaRota);
    L.polyline(coords, { color: '#15803d', weight: 5, dashArray: '10 8', lineJoin: 'round' })
      .bindTooltip('Rota acessível recomendada', { sticky: true, className: 'rotulo-rota' })
      .addTo(camadaRota);
  }

  /* ------------------------- Painel / lista ------------------------- */
  function desenharLista() {
    const ul = $('lista-pontos');
    const lista = visiveis();
    ul.innerHTML = '';
    if (!lista.length) {
      ul.innerHTML = '<li class="vazio">Nenhum ponto com esses filtros.</li>';
    }
    lista.forEach((p) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      if (estado.selecionado === p.id) b.classList.add('sel');
      b.innerHTML = `<span class="dot ${p.status}" aria-hidden="true">${STATUS[p.status].icone}</span>
        <span><span class="nome"></span><span class="meta">${STATUS[p.status].rotulo}${p.verificado ? '' : ' · posição aproximada'}</span></span>`;
      b.querySelector('.nome').textContent = p.nome;
      b.setAttribute('aria-label', `${p.nome}, ${STATUS[p.status].rotulo}`);
      b.addEventListener('click', () => abrirCartao(p.id, true));
      li.appendChild(b);
      ul.appendChild(li);
    });

    const todos = visiveis();
    $('contagem-celular').textContent = `· ${todos.length} pontos`;
    ['acessivel', 'atencao', 'barreira'].forEach((s) => {
      $('n-' + s).textContent = todos.filter((p) => p.status === s).length;
    });
  }

  function atualizarTudo() { desenharMapa(); desenharLista(); }

  /* ------------------------- Cartão de detalhes ------------------------- */
  function abrirCartao(id, voar) {
    const p = estado.pontos.find((x) => x.id === id);
    if (!p) return;
    pararFala();
    const anterior = estado.selecionado;
    estado.selecionado = id;

    const selo = $('cartao-selo');
    selo.className = 'selo ' + p.status;
    selo.textContent = `${STATUS[p.status].icone} ${STATUS[p.status].rotulo}`;
    $('cartao-titulo').textContent = p.nome;
    $('cartao-nbr').textContent = p.nbr || 'ABNT NBR 9050:2020';
    $('cartao-desc').textContent = p.descricao;
    $('cartao-aprox').hidden = !!p.verificado;
    $('cartao-perfis').textContent = (p.perfis || []).map((k) => PERFIS[k]).join(', ') || '—';
    mostrarFoto(p.foto);
    $('btn-excluir').hidden = !String(p.id).startsWith('u_');

    $('cartao').hidden = false;
    document.body.classList.add('cartao-aberto');
    if (ehCelular()) fecharPainel();

    // realça o pino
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

  // Centraliza o ponto; no celular, desloca para cima para não ficar sob o cartão
  function voarPara(lat, lng, zoom) {
    let alvo = L.latLng(lat, lng);
    if (ehCelular()) {
      requestAnimationFrame(() => {
        const altura = $('cartao').hidden ? 0 : $('cartao').offsetHeight;
        const pt = mapa.project(alvo, zoom).add([0, altura / 2]);
        mapa.flyTo(mapa.unproject(pt, zoom), zoom, { duration: .6 });
      });
    } else {
      mapa.flyTo(alvo, zoom, { duration: .6 });
    }
  }

  // Arrastar o cartão para baixo fecha (celular)
  (function () {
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
  }

  function mostrarFoto(url) {
    const fig = $('cartao-foto');
    if (url) { fig.querySelector('img').src = url; fig.querySelector('img').alt = 'Foto do local: ' + $('cartao-titulo').textContent; fig.hidden = false; }
    else { fig.hidden = true; fig.querySelector('img').src = ''; }
  }

  // Reduz a foto (máx. 900 px) para caber no armazenamento do navegador
  function lerFoto(arquivo) {
    return new Promise((ok, erro) => {
      const leitor = new FileReader();
      leitor.onerror = erro;
      leitor.onload = () => {
        const img = new Image();
        img.onerror = () => ok(leitor.result);
        img.onload = () => {
          const max = 900, k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          ok(c.toDataURL('image/jpeg', .75));
        };
        img.src = leitor.result;
      };
      leitor.readAsDataURL(arquivo);
    });
  }

  $('btn-fechar-cartao').addEventListener('click', fecharCartao);

  $('inp-foto').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    const p = estado.pontos.find((x) => x.id === estado.selecionado);
    e.target.value = '';
    if (!f || !p) return;
    p.foto = await lerFoto(f);
    mostrarFoto(p.foto); salvar(); toast('Foto adicionada');
  });

  $('btn-como-chegar').addEventListener('click', () => {
    const p = estado.pontos.find((x) => x.id === estado.selecionado);
    if (p) window.open(`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=walking`, '_blank', 'noopener');
  });

  $('btn-excluir').addEventListener('click', () => {
    const p = estado.pontos.find((x) => x.id === estado.selecionado);
    if (!p || !confirm(`Excluir o ponto “${p.nome}”?`)) return;
    estado.pontos = estado.pontos.filter((x) => x.id !== p.id);
    salvar(); fecharCartao(); atualizarTudo(); toast('Ponto excluído');
  });

  /* ------------------------- Voz (Web Speech API) ------------------------- */
  let falando = false;
  function falar(texto, botao) {
    if (!('speechSynthesis' in window)) { toast('Este navegador não lê textos em voz alta.'); return; }
    if (falando) { pararFala(); return; }
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = 'pt-BR';
    u.onend = u.onerror = pararFala;
    falando = true;
    if (botao) { botao.dataset.txt = botao.textContent; botao.textContent = '■ Parar'; botao.setAttribute('aria-pressed', 'true'); }
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
  function pararFala() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    falando = false;
    ['btn-falar', 'btn-resumo'].forEach((id) => {
      const b = $(id);
      if (b.dataset.txt) { b.textContent = b.dataset.txt; delete b.dataset.txt; }
      b.removeAttribute('aria-pressed');
    });
  }

  $('btn-falar').addEventListener('click', (e) => {
    const p = estado.pontos.find((x) => x.id === estado.selecionado);
    if (!p) return;
    falar(`${p.nome}. Situação: ${STATUS[p.status].rotulo}. ${p.descricao}. Impacta: ${(p.perfis || []).map((k) => PERFIS[k]).join(', ')}.`, e.currentTarget);
  });

  $('btn-resumo').addEventListener('click', (e) => {
    const v = visiveis();
    const n = (s) => v.filter((p) => p.status === s).length;
    const barreiras = v.filter((p) => p.status === 'barreira').map((p) => p.nome).join('; ');
    falar(`Parque da Jaqueira. ${v.length} pontos no mapa: ${n('acessivel')} acessíveis, ${n('atencao')} de atenção e ${n('barreira')} barreiras.` +
      (barreiras ? ` Barreiras: ${barreiras}.` : ''), e.currentTarget);
  });

  /* ------------------------- Novo ponto ------------------------- */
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

  function abrirModal(lat, lng) {
    cancelarSelecao();
    $('form-ponto').dataset.lat = lat;
    $('form-ponto').dataset.lng = lng;
    $('form-coords').textContent = `Local: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    $('modal').hidden = false;
    $('f-nome').focus();
  }
  function fecharModal() { $('modal').hidden = true; }

  $('btn-reportar').addEventListener('click', iniciarSelecao);
  $('btn-cancelar-selecao').addEventListener('click', cancelarSelecao);
  $('btn-gps-aqui').addEventListener('click', () => obterPosicao((lat, lng) => abrirModal(lat, lng)));
  $('btn-fechar-modal').addEventListener('click', fecharModal);
  $('btn-cancelar-modal').addEventListener('click', fecharModal);

  $('form-ponto').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const arq = $('f-foto').files[0];
    const novo = {
      id: 'u_' + Date.now(),
      nome: $('f-nome').value.trim(),
      lat: +(+f.dataset.lat).toFixed(6),
      lng: +(+f.dataset.lng).toFixed(6),
      status: f.querySelector('input[name="f-status"]:checked').value,
      perfis: [...f.querySelectorAll('input[name="f-perfis"]:checked')].map((x) => x.value),
      nbr: $('f-nbr').value,
      descricao: $('f-desc').value.trim(),
      verificado: true,
      foto: arq ? await lerFoto(arq) : null
    };
    estado.pontos.push(novo);
    estado.status.add(novo.status);
    sincronizarChipsStatus();
    salvar(); fecharModal(); f.reset();
    atualizarTudo(); abrirCartao(novo.id, true);
    toast('Ponto salvo no mapa');
  });

  /* ------------------------- Geolocalização ------------------------- */
  function obterPosicao(cb) {
    if (!navigator.geolocation) { toast('GPS indisponível neste aparelho.'); return; }
    toast('Obtendo sua localização…');
    navigator.geolocation.getCurrentPosition(
      (pos) => cb(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
      () => toast('Não foi possível obter a localização (permissão negada?).'),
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
    mapa.flyTo([lat, lng], 18);
  }));

  /* ------------------------- Filtros ------------------------- */
  document.querySelectorAll('[data-perfil]').forEach((b) => b.addEventListener('click', () => {
    estado.perfil = b.dataset.perfil;
    document.querySelectorAll('[data-perfil]').forEach((x) => {
      const on = x === b; x.classList.toggle('ativo', on); x.setAttribute('aria-pressed', on);
    });
    atualizarTudo();
  }));

  function sincronizarChipsStatus() {
    document.querySelectorAll('[data-status]').forEach((x) => {
      const on = estado.status.has(x.dataset.status);
      x.classList.toggle('ativo', on); x.setAttribute('aria-pressed', on);
    });
  }
  document.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', () => {
    const s = b.dataset.status;
    estado.status.has(s) ? estado.status.delete(s) : estado.status.add(s);
    sincronizarChipsStatus(); atualizarTudo();
  }));

  $('chk-rota').addEventListener('change', (e) => { estado.mostrarRota = e.target.checked; desenharRota(); });

  $('chk-edicao').addEventListener('change', (e) => {
    estado.editando = e.target.checked;
    document.body.classList.toggle('editando', estado.editando);
    desenharMapa();
    toast(estado.editando ? 'Modo levantamento: arraste os pinos para a posição real' : 'Modo levantamento desligado');
  });

  /* ------------------------- Exportar / importar ------------------------- */
  $('btn-exportar').addEventListener('click', () => {
    const dados = { geradoEm: new Date().toISOString(), local: 'Parque da Jaqueira, Recife/PE', rotaAcessivel: estado.rota, pontos: estado.pontos };
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'jaqueira-acessivel-dados.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  $('inp-importar').addEventListener('change', (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    f.text().then((t) => {
      const d = JSON.parse(t);
      const pts = Array.isArray(d) ? d : d.pontos;
      if (!Array.isArray(pts) || !pts.every((p) => p.id && typeof p.lat === 'number' && typeof p.lng === 'number' && STATUS[p.status])) throw new Error();
      estado.pontos = pts;
      if (Array.isArray(d.rotaAcessivel)) estado.rota = d.rotaAcessivel;
      salvar(); fecharCartao(); atualizarTudo(); toast(`${pts.length} pontos importados`);
    }).catch(() => toast('Arquivo inválido.'));
  });

  $('btn-restaurar').addEventListener('click', () => {
    if (!confirm('Apagar as alterações feitas neste navegador e voltar aos dados originais?')) return;
    estado.pontos = copiaBase(); estado.rota = BASE.rotaAcessivel.slice();
    salvar(); fecharCartao(); atualizarTudo();
    if (mapa) mapa.flyTo(BASE.centro, BASE.zoomInicial);
    toast('Dados originais restaurados');
  });

  /* ------------------------- Acessibilidade da interface ------------------------- */
  $('btn-a11y').addEventListener('click', () => {
    const pop = $('a11y-pop');
    pop.hidden = !pop.hidden;
    $('btn-a11y').setAttribute('aria-expanded', String(!pop.hidden));
  });
  $('btn-contraste').addEventListener('click', (e) => {
    const on = document.body.classList.toggle('alto-contraste');
    e.currentTarget.setAttribute('aria-pressed', on);
  });
  function ajustarFonte(d) {
    estado.fonte = Math.min(140, Math.max(85, estado.fonte + d));
    document.documentElement.style.fontSize = estado.fonte + '%';
    document.body.style.fontSize = (15 * estado.fonte / 100) + 'px';
  }
  $('btn-fonte-mais').addEventListener('click', () => ajustarFonte(10));
  $('btn-fonte-menos').addEventListener('click', () => ajustarFonte(-10));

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
  $('btn-painel').addEventListener('click', () => document.body.classList.contains('painel-fechado') ? abrirPainel() : fecharPainel());
  $('btn-fechar-painel').addEventListener('click', () => { fecharPainel(); $('btn-painel').focus(); });
  $('fundo-painel').addEventListener('click', fecharPainel);
  if (ehCelular()) fecharPainel();
  // Ao girar a tela / redimensionar: garante estado coerente
  window.matchMedia('(max-width: 800px)').addEventListener('change', (e) => {
    if (e.matches) fecharPainel(); else { document.body.classList.remove('painel-fechado'); $('fundo-painel').hidden = true; }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('modal').hidden) fecharModal();
    else if (ehCelular() && !document.body.classList.contains('painel-fechado')) fecharPainel();
    else if (estado.selecionando) cancelarSelecao();
    else if (!$('cartao').hidden) fecharCartao();
    else $('a11y-pop').hidden = true;
  });

  /* ------------------------- Toast ------------------------- */
  let tToast;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(tToast); tToast = setTimeout(() => { t.hidden = true; }, 2800);
  }

  /* ------------------------- Início ------------------------- */
  iniciarMapa();
  atualizarTudo();
})();
