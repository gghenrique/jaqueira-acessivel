# Jaqueira Acessível

Protótipo de mapa colaborativo de rotas e barreiras de acessibilidade do **Parque da Jaqueira (Recife/PE)**, baseado na ABNT NBR 9050:2020.
Focado na disciplina de Desenho Universal e Acessibilidade.
## Como abrir
Abra `index.html` no navegador (precisa de internet para carregar o mapa).
Para usar no celular em campo (GPS e câmera), publique a pasta em um serviço gratuito como GitHub Pages ou Netlify Drop, porque o GPS só funciona em páginas `https://`.

## Estrutura
| Arquivo | O que tem |
|---|---|
| `index.html` | Estrutura da página |
| `css/style.css` | Visual, modo alto contraste e versão celular |
| `js/dados.js` | **Pontos do levantamento e rota acessível**. É aqui que se editam os dados |
| `js/app.js` | Lógica: mapa, filtros, cadastro, voz, exportação |

## Funcionalidades
- Mapa real (Esri, sem chave de API): ruas, satélite e topográfico, com seletor de camadas no canto superior direito.
- Pinos com cor **e** símbolo (✓ ! ✕), para não depender só da cor. Pino tracejado = posição ainda não conferida.
- Filtro por perfil (cadeira de rodas, baixa visão, pessoa idosa) e por situação.
- Rota acessível recomendada, ligada aos pontos (`rotaAcessivel` em `dados.js`).
- Lista textual dos pontos, que é a alternativa ao mapa para leitores de tela.
- Cartão de detalhes com item da NBR 9050, foto, leitura em voz alta e "Como chegar" (Google Maps).
- Reportar ponto tocando no mapa ou com o GPS do celular, com foto da câmera.
- **Modo levantamento**: arraste os pinos para a posição exata. O ponto passa a contar como "verificado".
- Exportar/importar os dados em JSON, para juntar o levantamento de cada integrante.
- Alto contraste, ajuste do tamanho do texto, navegação por teclado (Tab/Enter/Esc) e resumo falado.
- Versão para celular: painel em gaveta lateral, detalhes em cartão que sobe de baixo (arraste para baixo para fechar), botões com área de toque de pelo menos 44 px, formulário em tela cheia e ajuste ao entalhe do iPhone.

## Atenção: posições dos pontos
As coordenadas iniciais em `dados.js` são **aproximadas**. Para corrigi-las:
1. No parque, ligue o **Modo levantamento** e arraste cada pino até o local real. A imagem de satélite ajuda.
2. Clique em **Exportar dados**.
3. Copie os valores de `lat`/`lng` do arquivo exportado para o `js/dados.js`, ou use **Importar** em outro aparelho.

Os dados ficam salvos no navegador (localStorage). "Restaurar dados originais" volta ao conteúdo de `dados.js`.
