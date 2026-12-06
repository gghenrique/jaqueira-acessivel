/* =========================================================================
   Jaqueira Acessível — motor de rotas acessíveis (Dijkstra + guia passo a passo)
   -------------------------------------------------------------------------
   Calcula rotas reais sobre a rede de caminhos internos do parque:
   - Prioriza trechos acessíveis e evita barreiras conforme o perfil ativo.
   - Ordena múltiplos destinos (vizinho mais próximo + refinamento 2-opt).
   - Detecta pontos de atenção das arestas E barreiras/alertas reportados
     próximos ao trajeto, além de referências visuais/táteis para orientação.
   ========================================================================= */
(function () {
  'use strict';

  const RAIO_TERRA = 6371000;

  function distanciaMetros(a, b) {
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const lat1 = a.lat * rad;
    const lat2 = b.lat * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return 2 * RAIO_TERRA * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  // Distância mínima de um ponto P ao segmento AB (aproximação local em metros)
  function distanciaPontoSegmento(p, a, b) {
    const ky = 111320;
    const kx = 111320 * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180);
    const ax = a.lng * kx, ay = a.lat * ky;
    const bx = b.lng * kx, by = b.lat * ky;
    const px = p.lng * kx, py = p.lat * ky;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  // Constrói o grafo unindo pontos ativos (com coordenadas atualizadas) + nós intermediários
  function construirGrafo(pontos, nosCaminho, arestas) {
    const nos = new Map();
    pontos.forEach((p) => {
      nos.set(p.id, {
        id: p.id,
        nome: p.nome,
        lat: p.lat,
        lng: p.lng,
        status: p.status,
        perfis: p.perfis || [],
        nbr: p.nbr || '',
        referencia: p.referencia || p.descricao || '',
        ehPonto: true,
        ponto: p
      });
    });
    (nosCaminho || []).forEach((n) => {
      if (!nos.has(n.id)) {
        nos.set(n.id, {
          id: n.id,
          nome: n.nome,
          lat: n.lat,
          lng: n.lng,
          status: 'acessivel',
          perfis: [],
          referencia: n.referencia || '',
          ehPonto: false,
          ponto: null
        });
      }
    });

    const adj = new Map();
    nos.forEach((_, id) => adj.set(id, []));

    (arestas || []).forEach((e, idx) => {
      const a = nos.get(e.de);
      const b = nos.get(e.para);
      if (!a || !b) return;
      const dist = distanciaMetros(a, b);
      // Status efetivo considera também se um dos extremos intermediários foi editado pelo usuário
      const baseEdge = {
        idx,
        acessibilidade: e.acessibilidade || 'acessivel',
        piso: e.piso || 'Pavimento interno',
        referencia: e.referencia || '',
        atencao: e.atencao || null,
        perfisRestritos: e.perfisRestritos || []
      };
      adj.get(e.de).push({ ...baseEdge, de: e.de, para: e.para, dist });
      adj.get(e.para).push({ ...baseEdge, de: e.para, para: e.de, dist });
    });

    // Conecta pontos novos criados pelo usuário (u_...) ao nó mais próximo da rede
    const nosRedeIds = [...adj.entries()].filter(([, list]) => list.length > 0).map(([id]) => id);
    pontos.forEach((p) => {
      if ((adj.get(p.id) || []).length > 0 || !nosRedeIds.length) return;
      let melhorId = null, melhorDist = Infinity;
      nosRedeIds.forEach((nid) => {
        const d = distanciaMetros(p, nos.get(nid));
        if (d < melhorDist) { melhorDist = d; melhorId = nid; }
      });
      if (melhorId) {
        const edge = {
          idx: 'u_' + p.id,
          acessibilidade: p.status === 'barreira' ? 'barreira' : (p.status === 'atencao' ? 'atencao' : 'acessivel'),
          piso: 'Aproximação até ponto reportado em campo',
          referencia: `Aproximação final para ${p.nome}.`,
          atencao: p.status !== 'acessivel' ? p.descricao : null,
          perfisRestritos: p.perfis || [],
          dist: melhorDist,
          dinamica: true
        };
        adj.get(p.id).push({ ...edge, de: p.id, para: melhorId });
        adj.get(melhorId).push({ ...edge, de: melhorId, para: p.id });
      }
    });

    return { nos, adj };
  }

  // Encontra o nó da rede mais próximo de uma coordenada (usado com GPS)
  function noMaisProximo(lat, lng, grafo) {
    let melhor = null, menor = Infinity;
    grafo.nos.forEach((no) => {
      if (!(grafo.adj.get(no.id) || []).length) return;
      const d = distanciaMetros({ lat, lng }, no);
      if (d < menor) { menor = d; melhor = no; }
    });
    return melhor ? { no: melhor, distancia: menor } : null;
  }

  // Custo ponderado da aresta considerando acessibilidade + perfil + barreiras próximas
  function custoAresta(aresta, grafo, opcoes, barreirasProximas, destinoFinalId) {
    let mult = 1.0;
    const { priorizarAcessivel, perfil } = opcoes;

    const afetaPerfil =
      perfil === 'todos' ||
      !aresta.perfisRestritos.length ||
      aresta.perfisRestritos.includes(perfil);

    const noDestino = grafo.nos.get(aresta.para);
    const destinoEhBarreira = noDestino && noDestino.ehPonto && noDestino.status === 'barreira' && noDestino.id !== destinoFinalId;

    if (priorizarAcessivel) {
      if (aresta.acessibilidade === 'barreira' || destinoEhBarreira) {
        mult = afetaPerfil ? 28.0 : 8.0;
      } else if (aresta.acessibilidade === 'atencao') {
        mult = afetaPerfil ? 2.6 : 1.4;
      }
      // Penaliza se algum ponto de barreira reportado pelo usuário estiver em cima desse trecho
      if (barreirasProximas && barreirasProximas.length) {
        const temBarreira = barreirasProximas.some((bp) => bp.status === 'barreira' && (perfil === 'todos' || (bp.perfis || []).includes(perfil)));
        if (temBarreira) mult = Math.max(mult, 18.0);
      }
    } else {
      // Modo distância curta: penalidade leve apenas para empatar a favor do acessível
      if (aresta.acessibilidade === 'barreira') mult = 1.15;
    }

    return Math.max(1, aresta.dist) * mult;
  }

  // Pontos de atenção/barreira do usuário próximos a uma aresta (exceto os extremos já tratados)
  function encontrarPontosProximosAresta(aresta, grafo, pontos) {
    const a = grafo.nos.get(aresta.de);
    const b = grafo.nos.get(aresta.para);
    if (!a || !b) return [];
    return pontos.filter((p) => {
      if (p.status === 'acessivel') return false;
      if (p.id === aresta.de || p.id === aresta.para) return false;
      return distanciaPontoSegmento(p, a, b) <= 22;
    });
  }

  // Dijkstra entre dois nós
  function dijkstra(origemId, destinoId, grafo, opcoes, mapaProximos) {
    if (origemId === destinoId) {
      return { custo: 0, dist: 0, nos: [origemId], arestas: [] };
    }
    const distCusto = new Map();
    const distReal = new Map();
    const prevNo = new Map();
    const prevAresta = new Map();
    const visitados = new Set();

    grafo.nos.forEach((_, id) => {
      distCusto.set(id, Infinity);
      distReal.set(id, Infinity);
    });
    distCusto.set(origemId, 0);
    distReal.set(origemId, 0);

    while (visitados.size < grafo.nos.size) {
      let atual = null, menor = Infinity;
      distCusto.forEach((val, id) => {
        if (!visitados.has(id) && val < menor) { menor = val; atual = id; }
      });
      if (atual === null || atual === destinoId) break;
      visitados.add(atual);

      (grafo.adj.get(atual) || []).forEach((aresta) => {
        if (visitados.has(aresta.para)) return;
        const prox = mapaProximos.get(aresta.idx) || [];
        const peso = custoAresta(aresta, grafo, opcoes, prox, destinoId);
        const novoCusto = menor + peso;
        if (novoCusto < distCusto.get(aresta.para)) {
          distCusto.set(aresta.para, novoCusto);
          distReal.set(aresta.para, distReal.get(atual) + aresta.dist);
          prevNo.set(aresta.para, atual);
          prevAresta.set(aresta.para, aresta);
        }
      });
    }

    if (!prevNo.has(destinoId)) return null;

    const nos = [];
    const arestas = [];
    let cur = destinoId;
    while (cur !== origemId) {
      nos.unshift(cur);
      arestas.unshift(prevAresta.get(cur));
      cur = prevNo.get(cur);
    }
    nos.unshift(origemId);

    return {
      custo: distCusto.get(destinoId),
      dist: distReal.get(destinoId),
      nos,
      arestas
    };
  }

  // Ordena múltiplos destinos a partir da origem (vizinho mais próximo + 2-opt)
  function ordenarDestinos(origemId, destinoIds, grafo, opcoes, mapaProximos) {
    const unicos = [...new Set(destinoIds.filter((id) => id && id !== origemId))];
    if (unicos.length <= 1) return unicos;

    const cache = new Map();
    const custoPar = (a, b) => {
      const k = `${a}|${b}`;
      if (!cache.has(k)) {
        const res = dijkstra(a, b, grafo, opcoes, mapaProximos);
        cache.set(k, res ? res.custo : 1e9);
      }
      return cache.get(k);
    };

    // Vizinho mais próximo
    const ordem = [];
    const restantes = new Set(unicos);
    let atual = origemId;
    while (restantes.size) {
      let melhor = null, menor = Infinity;
      restantes.forEach((cand) => {
        const c = custoPar(atual, cand);
        if (c < menor) { menor = c; melhor = cand; }
      });
      ordem.push(melhor);
      restantes.delete(melhor);
      atual = melhor;
    }

    // Refinamento 2-opt
    const custoTotal = (seq) => {
      let total = custoPar(origemId, seq[0]);
      for (let i = 0; i < seq.length - 1; i++) total += custoPar(seq[i], seq[i + 1]);
      return total;
    };

    let melhorou = true;
    while (melhorou && ordem.length > 2) {
      melhorou = false;
      for (let i = 0; i < ordem.length - 1; i++) {
        for (let k = i + 1; k < ordem.length; k++) {
          const nova = ordem.slice(0, i).concat(ordem.slice(i, k + 1).reverse(), ordem.slice(k + 1));
          if (custoTotal(nova) + 0.01 < custoTotal(ordem)) {
            ordem.splice(0, ordem.length, ...nova);
            melhorou = true;
          }
        }
      }
    }

    return ordem;
  }

  // Velocidade média em m/min por perfil para estimar tempo realista
  function velocidadePerfil(perfil) {
    if (perfil === 'cadeirante') return 58;  // ~3,5 km/h
    if (perfil === 'idoso') return 52;       // ~3,1 km/h
    if (perfil === 'baixa-visao') return 55; // ~3,3 km/h
    return 72;                               // ~4,3 km/h
  }

  // Função principal exposta para o app
  function calcularRota({ origemId, origemGps, destinoIds, pontos, nosCaminho, arestas, perfil = 'todos', priorizarAcessivel = true }) {
    const grafo = construirGrafo(pontos, nosCaminho, arestas);
    const opcoes = { perfil, priorizarAcessivel };

    let inicioId = origemId;
    let conectorGps = null;

    if (origemGps) {
      const prox = noMaisProximo(origemGps.lat, origemGps.lng, grafo);
      if (!prox) return null;
      inicioId = prox.no.id;
      if (prox.distancia > 8) {
        conectorGps = {
          de: { lat: origemGps.lat, lng: origemGps.lng, nome: 'Sua localização atual' },
          para: prox.no,
          dist: prox.distancia
        };
      }
    }

    if (!inicioId || !grafo.nos.has(inicioId)) return null;

    // Pré-calcula pontos reportados próximos a cada aresta
    const mapaProximos = new Map();
    (arestas || []).forEach((e, idx) => {
      const a = grafo.nos.get(e.de), b = grafo.nos.get(e.para);
      if (!a || !b) return;
      mapaProximos.set(idx, encontrarPontosProximosAresta({ ...e, idx }, grafo, pontos));
    });

    const destinosOrdenados = ordenarDestinos(inicioId, destinoIds, grafo, opcoes, mapaProximos);
    if (!destinosOrdenados.length) return null;

    const sequenciaParadas = [inicioId, ...destinosOrdenados];
    const trechos = [];
    const passos = [];
    const alertasNoTrajeto = [];
    const referenciasNoTrajeto = [];
    const alertasVistos = new Set();
    const refsVistas = new Set();
    let distanciaTotal = conectorGps ? conectorGps.dist : 0;
    let qtdBarreiras = 0;
    let qtdAtencao = 0;

    // Passo inicial
    const noInicio = grafo.nos.get(inicioId);
    passos.push({
      tipo: 'partida',
      titulo: origemGps ? `Partida: Sua localização → ${noInicio.nome}` : `Partida: ${noInicio.nome}`,
      detalhe: noInicio.referencia || 'Início do percurso no Parque da Jaqueira.',
      lat: origemGps ? origemGps.lat : noInicio.lat,
      lng: origemGps ? origemGps.lng : noInicio.lng,
      pontoId: noInicio.ehPonto ? noInicio.id : null,
      status: noInicio.status
    });

    for (let s = 0; s < sequenciaParadas.length - 1; s++) {
      const deId = sequenciaParadas[s];
      const paraId = sequenciaParadas[s + 1];
      const seg = dijkstra(deId, paraId, grafo, opcoes, mapaProximos);
      if (!seg) return null;

      distanciaTotal += seg.dist;

      seg.arestas.forEach((ar, i) => {
        const nA = grafo.nos.get(ar.de);
        const nB = grafo.nos.get(ar.para);
        const prox = mapaProximos.get(ar.idx) || [];

        // Classificação visual do trecho
        let nivel = ar.acessibilidade;
        if (prox.some((p) => p.status === 'barreira')) nivel = 'barreira';
        else if (nivel === 'acessivel' && prox.some((p) => p.status === 'atencao')) nivel = 'atencao';

        if (nivel === 'barreira') qtdBarreiras++;
        else if (nivel === 'atencao') qtdAtencao++;

        trechos.push({
          de: nA,
          para: nB,
          coords: [[nA.lat, nA.lng], [nB.lat, nB.lng]],
          nivel,
          dist: ar.dist,
          piso: ar.piso,
          referencia: ar.referencia,
          atencao: ar.atencao,
          dinamica: !!ar.dinamica
        });

        // Registra ponto de atenção da aresta
        if (ar.atencao) {
          const chaveA = `ar_${ar.idx}`;
          if (!alertasVistos.has(chaveA)) {
            alertasVistos.add(chaveA);
            alertasNoTrajeto.push({
              tipo: nivel === 'barreira' ? 'barreira' : 'atencao',
              titulo: nivel === 'barreira' ? `Barreira no trecho: ${nB.nome}` : `Atenção no trecho: ${nB.nome}`,
              texto: ar.atencao,
              lat: (nA.lat + nB.lat) / 2,
              lng: (nA.lng + nB.lng) / 2,
              pontoId: nB.ehPonto ? nB.id : (nA.ehPonto ? nA.id : null)
            });
          }
        }

        // Registra pontos reportados próximos (barreiras / atenção)
        prox.forEach((bp) => {
          const chaveP = `pt_${bp.id}`;
          if (!alertasVistos.has(chaveP)) {
            alertasVistos.add(chaveP);
            alertasNoTrajeto.push({
              tipo: bp.status === 'barreira' ? 'barreira' : 'atencao',
              titulo: `Próximo ao trajeto: ${bp.nome}`,
              texto: bp.descricao,
              lat: bp.lat,
              lng: bp.lng,
              pontoId: bp.id
            });
          }
        });

        // Registra referências de orientação (locais intermediários pelos quais a rota passa)
        const ehParadaFinalDoTrecho = i === seg.arestas.length - 1;
        if (!ehParadaFinalDoTrecho && nB.ehPonto && !refsVistas.has(nB.id)) {
          refsVistas.add(nB.id);
          referenciasNoTrajeto.push({
            id: nB.id,
            nome: nB.nome,
            texto: nB.referencia || `Passe por ${nB.nome} como referência de orientação.`,
            lat: nB.lat,
            lng: nB.lng,
            status: nB.status
          });
        }

        // Passo textual da instrução
        const passo = {
          tipo: ehParadaFinalDoTrecho ? 'destino' : 'caminho',
          ordemDestino: ehParadaFinalDoTrecho ? s + 1 : null,
          titulo: ehParadaFinalDoTrecho ? `Destino ${s + 1}: ${nB.nome}` : `Siga até ${nB.nome}`,
          distancia: Math.round(ar.dist),
          piso: ar.piso,
          nivel,
          referencia: ar.referencia || nB.referencia || '',
          atencao: ar.atencao || (ehParadaFinalDoTrecho && nB.status !== 'acessivel' ? nB.ponto.descricao : null),
          lat: nB.lat,
          lng: nB.lng,
          pontoId: nB.ehPonto ? nB.id : null,
          status: nB.status
        };
        passos.push(passo);
      });
    }

    const tempoMin = Math.max(1, Math.round(distanciaTotal / velocidadePerfil(perfil)));
    const classificacao = qtdBarreiras > 0 ? 'barreira' : (qtdAtencao > 0 ? 'atencao' : 'acessivel');

    // Texto completo pronto para leitura por voz (Web Speech API)
    const resumoVoz = montarNarracao({
      distanciaTotal,
      tempoMin,
      classificacao,
      passos,
      alertasNoTrajeto,
      destinosOrdenados,
      grafo
    });

    return {
      origemId: inicioId,
      origemGps: origemGps || null,
      conectorGps,
      destinosOrdenados,
      sequenciaParadas,
      trechos,
      passos,
      alertas: alertasNoTrajeto,
      referencias: referenciasNoTrajeto,
      distanciaTotal: Math.round(distanciaTotal),
      tempoMin,
      classificacao,
      qtdBarreiras,
      qtdAtencao,
      resumoVoz
    };
  }

  function montarNarracao({ distanciaTotal, tempoMin, classificacao, passos, alertasNoTrajeto }) {
    const label = classificacao === 'acessivel'
      ? 'Rota totalmente acessível'
      : (classificacao === 'atencao' ? 'Rota acessível com pontos de atenção' : 'Rota com barreira inevitável no trajeto ou no destino');

    const partes = [
      `${label}. Distância aproximada de ${Math.round(distanciaTotal)} metros, tempo estimado de ${tempoMin} minuto${tempoMin > 1 ? 's' : ''}.`
    ];

    passos.forEach((p, idx) => {
      if (idx === 0) {
        partes.push(`${p.titulo}. ${p.detalhe}`);
      } else {
        let frase = `${p.titulo}, cerca de ${p.distancia} metros.`;
        if (p.referencia) frase += ` Referência: ${p.referencia}`;
        if (p.atencao) frase += ` Atenção: ${p.atencao}`;
        partes.push(frase);
      }
    });

    if (alertasNoTrajeto.length) {
      partes.push(`Total de ${alertasNoTrajeto.length} ponto${alertasNoTrajeto.length > 1 ? 's' : ''} de atenção destacados ao longo do percurso.`);
    }

    return partes.join(' ');
  }

  window.JAQUEIRA_ROTAS = {
    distanciaMetros,
    construirGrafo,
    noMaisProximo,
    calcularRota
  };
})();
