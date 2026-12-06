# Jaqueira Acessível

Mapa colaborativo e **planejador de rotas acessíveis** do **Parque da Jaqueira (Recife/PE)**, baseado na **ABNT NBR 9050:2020**. Projeto de intervenção da disciplina de Desenho Universal e Acessibilidade (UPE Poli).

## Como abrir
Abra `index.html` no navegador (é preciso internet para carregar o mapa da Esri).
Para usar no celular em campo (GPS e câmera), publique a pasta em um serviço gratuito como **GitHub Pages** ou **Netlify Drop**, pois o GPS exige `https://`.

## Estrutura
| Arquivo | O que tem |
|---|---|
| `index.html` | Página: abas **Locais** e **Como ir**, painel de rota sobre o mapa, cartão do local e formulário de aviso |
| `css/style.css` | Visual responsivo, alto contraste e suporte a movimento reduzido |
| `js/dados.js` | 16 pontos do parque, rede de caminhos e 4 passeios prontos |
| `js/rotas.js` | Cálculo das rotas e do guia passo a passo |
| `js/app.js` | Mapa, lista, busca, acompanhamento da rota, voz, avisos e exportação de dados |

## Funcionalidades

### Mapa e locais
- Mapa da Esri com camadas de ruas, satélite e topográfico, e botão **⌖** para centralizar no parque.
- **16 pontos catalogados**, cada um com status de acessibilidade: **✓ Acessível**, **! Atenção** ou **✕ Barreira**.
- Aba **Locais** com a lista completa e **busca** por nome, descrição, categoria ou critério da NBR 9050.
- **Cartão do local** com status, descrição, referência de localização, foto (quando houver), botão **Ir até aqui**, **Ouvir** e, em "Mais opções", categoria, critério NBR 9050, quem é mais afetado, link para o Google Maps, foto, edição e exclusão.
- **Ouvir resumo do parque**: leitura em voz alta de quantos pontos são acessíveis, de atenção ou barreiras.

### Rota no mapa
- Botão **🧭 Rota** (ou aba **Como ir**) abre o painel de rota sobre o mapa (folha inferior no celular).
- **Montar:** escolha a partida (lista ou **📍 GPS**) e um ou vários destinos. O sistema ordena as paradas e calcula o caminho pela rede interna do parque.
- **Passeios prontos:** Circuito 100% Acessível, Família & Descanso, Esporte & Bike e Histórico (Capela + Anfiteatro).
- **Preferências:** *Evitar barreiras (caminho mais seguro)* e *Mostrar pontos de referência no caminho*.
- **Resultado:** selo de rota acessível ou com atenção, distância total, tempo estimado e aviso quando não houver caminho totalmente acessível.
- **Acompanhar:** barra de progresso por parada, trecho atual em destaque e paradas concluídas em cinza com ✓. Botões **Cheguei**, **Parada anterior**, **Ver este trecho**, **Ver rota toda** e **Editar rota**.
- **Seguir por GPS:** mostra sua posição no mapa, informa quanto falta e avança sozinho a cerca de 25 m da parada.
- **⚠ Atenção no caminho**, **Referências no caminho** e **Passo a passo completo**, tudo no painel.
- **🔊 Ouvir caminho:** leitura da rota em voz alta.
- **✕ Encerrar rota**, ✕ (fecha o painel e a rota continua) e ▾ (minimiza).

### Participação da comunidade
- **⚠ Avisar barreira:** formulário simples (nome, situação, descrição, foto) para registrar um problema tocando no mapa ou usando **Estou aqui**. Em *Detalhes opcionais* há referência, categoria e critério técnico da NBR 9050.
- **◎ Onde estou:** mostra sua posição no mapa.
- **Opções avançadas (equipe de campo):** arrastar pinos para corrigir posições, exportar **JSON** ou **dados.js**, importar levantamentos (com opção de mesclar) e restaurar os dados originais. As alterações ficam salvas no navegador.

### Acessibilidade da própria interface
- **Alto contraste** e **tamanho da letra** ajustável (preferências salvas).
- Fonte de alta legibilidade (Atkinson Hyperlegible).
- Navegação por teclado, link de pular para a lista, rótulos para leitores de tela e avisos falados.
- Respeita a preferência de movimento reduzido.

## Atenção: posições dos pontos
As coordenadas em `js/dados.js` são **aproximadas** (`verificado: false`). Para calibrar em campo:
1. Em **Opções avançadas**, ative **Arrastar pinos no mapa** e leve cada pino ao local real usando a camada de satélite. As rotas acompanham a nova posição.
2. Clique em **⬇ dados.js** e substitua o arquivo `js/dados.js` do projeto.
