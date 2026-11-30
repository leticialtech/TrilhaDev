/*
  Script: Dashboard
  Autora: Letícia Leme Medeiros (Aluna 2) - RA 26001789
  Projeto Integrador II - Sistema de Acompanhamento de Demandas
  Reunião 3: calculava os indicadores a partir de uma lista fixa (mock).
  Reunião 5: busca os indicadores na API (GET /dashboard), que lê o banco Oracle.
             Nenhum número da tela é fixo: tudo vem da resposta da API.
             Se a API responder com erro (400, 404, 500) ou estiver fora do ar,
             a mensagem aparece na tela, e não só no console.

  Dica para a apresentação:
    dashboard.html            -> projetos da pessoa logada (Administrador: todos)
    dashboard.html?projeto=2  -> só o projeto 2 (403 se a pessoa não participa dele)
    dashboard.html?projeto=99 -> mostra o erro 404 que a API devolve

  Padronização (16/11): usa o login do grupo (sessao.js). Sem ninguém logado, a tela
  manda para o login; com login, mostra o perfil e as iniciais no topo.
  O endereço da API (API_URL) agora vem do sessao.js.
  Acesso (26/11): envia quem está logado; a API mostra só os projetos da pessoa.
*/

// Cor do badge de cada perfil (classes do dashboard.css, as mesmas das outras telas)
const CLASSE_PERFIL = {
  "Administrador": "administrador",
  "Líder de Projeto": "lider",
  "Membro da Equipe": "membro"
};

// Valores aceitos pelo escopo, na mesma ordem dos gráficos e legendas
const STATUS = ["Aberta", "Em andamento", "Em revisão", "Concluída", "Cancelada"];
const PRIORIDADES = ["Crítica", "Alta", "Média", "Baixa"];
const TIPOS = ["Tarefa", "Defeito", "Melhoria", "Documentação"];

// Cores das fatias das roscas (variáveis do dashboard.css, mesma ordem das legendas)
const CORES_PRIORIDADE = ["var(--vermelho)", "var(--laranja)", "var(--azul)", "var(--verde)"];
const CORES_TIPO = ["var(--roxo)", "var(--vermelho)", "var(--verde)", "var(--laranja)"];

// Monta o endereço do GET /dashboard.
// Se a página foi aberta como dashboard.html?projeto=2, repassa o projeto para a API.
function montarUrlDashboard() {
  const projeto = new URLSearchParams(window.location.search).get("projeto");
  const url = new URL("/dashboard", API_URL);
  if (projeto !== null) {
    url.searchParams.set("projeto", projeto);
  }
  return url.toString();
}

// Mostra uma mensagem de erro no topo da tela e tira o "Carregando..." das listas
function mostrarErro(texto) {
  const caixa = document.getElementById("mensagem-erro");
  caixa.textContent = texto;
  caixa.hidden = false;

  ["lista-criticas", "lista-prazo"].forEach(id => {
    const aviso = document.createElement("li");
    aviso.className = "lista-vazia";
    aviso.textContent = "Sem dados: veja a mensagem de erro acima.";
    document.getElementById(id).replaceChildren(aviso);
  });
}

function esconderErro() {
  document.getElementById("mensagem-erro").hidden = true;
}

// "2026-11-10" -> "10/11/2026" (sem usar Date, para o fuso horário não mudar o dia)
function formatarData(dataIso) {
  if (!dataIso) return "sem prazo";
  const [ano, mes, dia] = dataIso.split("-");
  return `${dia}/${mes}/${ano}`;
}

// Texto curto de quanto falta para o prazo
function textoDiasRestantes(dias) {
  if (dias === 0) return "vence hoje";
  if (dias === 1) return "vence amanhã";
  return `vence em ${dias} dias`;
}

// Preenche os três cards de resumo
function atualizarCards(dados) {
  document.getElementById("total-demandas").textContent = dados.total;
  document.getElementById("criticas-abertas").textContent = dados.criticasEmAberto.length;
  document.getElementById("proximas-prazo").textContent = dados.proximasDoPrazo.length;
}

// Ajusta a altura e o número de cada barra do gráfico por status
function atualizarBarras(porStatus) {
  const contagens = STATUS.map(status => porStatus[status] ?? 0);
  const maior = Math.max(...contagens, 1); // evita divisão por zero

  document.querySelectorAll(".coluna-barra").forEach(coluna => {
    const quantidade = contagens[STATUS.indexOf(coluna.dataset.status)];
    // A maior barra ocupa 100% e as demais são proporcionais a ela
    coluna.querySelector(".barra-vertical").style.height = (quantidade / maior) * 100 + "%";
    coluna.querySelector(".valor-barra").textContent = quantidade;
  });
}

// Escreve a quantidade ao lado de cada item da legenda de uma rosca
function atualizarLegenda(atributo, quantidades) {
  document.querySelectorAll(`[${atributo}]`).forEach(campo => {
    campo.textContent = quantidades[campo.getAttribute(atributo)] ?? 0;
  });
}

// Monta o conic-gradient de uma rosca a partir das quantidades de cada fatia
function montarRosca(seletor, contagens, cores) {
  const rosca = document.querySelector(seletor);
  const total = contagens.reduce((soma, qtd) => soma + qtd, 0);

  if (total === 0) {
    rosca.style.background = "var(--grafite-claro)"; // sem demandas: rosca cinza
    return;
  }

  let acumulado = 0;
  const fatias = contagens.map((qtd, i) => {
    const inicio = acumulado;
    acumulado += (qtd / total) * 100;
    return `${cores[i]} ${inicio}% ${acumulado}%`;
  });
  rosca.style.background = `conic-gradient(${fatias.join(", ")})`;
}

// Monta uma lista de demandas (título com link para os detalhes + informações).
// Usa textContent em vez de innerHTML: o título vem do usuário e não pode virar HTML.
function preencherLista(idLista, demandas, mensagemVazia, textoPrazo) {
  const lista = document.getElementById(idLista);
  lista.replaceChildren();

  if (demandas.length === 0) {
    const vazio = document.createElement("li");
    vazio.className = "lista-vazia";
    vazio.textContent = mensagemVazia;
    lista.append(vazio);
    return;
  }

  demandas.forEach(demanda => {
    const item = document.createElement("li");

    const link = document.createElement("a");
    link.href = `detalhes_demanda.html?id=${encodeURIComponent(demanda.id)}`;
    link.textContent = demanda.titulo;

    const info = document.createElement("span");
    info.className = "info-demanda";
    const responsavel = demanda.responsavel ?? "sem responsável";
    info.textContent = `${demanda.projeto} · ${demanda.status} · ${responsavel} · ${textoPrazo(demanda)}`;

    item.append(link, info);
    lista.append(item);
  });
}

// Mostra na tela os critérios de "em aberto" e "próximas do prazo" definidos pela equipe
function mostrarCriterios(criterios) {
  document.getElementById("criterio-aberto").textContent = criterios.emAberto;
  document.getElementById("criterio-prazo").textContent = criterios.proximasDoPrazo;
}

// Atualiza o dashboard inteiro com a resposta da API
function atualizarDashboard(dados) {
  if (dados.projeto) {
    document.getElementById("titulo-dashboard").textContent = `Dashboard · ${dados.projeto.nome}`;
  }
  atualizarCards(dados);
  atualizarBarras(dados.porStatus);
  montarRosca(".donut-prioridade", PRIORIDADES.map(p => dados.porPrioridade[p] ?? 0), CORES_PRIORIDADE);
  montarRosca(".donut-tipo", TIPOS.map(t => dados.porTipo[t] ?? 0), CORES_TIPO);
  atualizarLegenda("data-qtd-prioridade", dados.porPrioridade);
  atualizarLegenda("data-qtd-tipo", dados.porTipo);
  preencherLista("lista-criticas", dados.criticasEmAberto,
    "Nenhuma demanda crítica em aberto.",
    demanda => `prazo ${formatarData(demanda.prazo)}`);
  preencherLista("lista-prazo", dados.proximasDoPrazo,
    "Nenhuma demanda vence nos próximos dias.",
    demanda => `${textoDiasRestantes(demanda.diasRestantes)} (${formatarData(demanda.prazo)})`);
  mostrarCriterios(dados.criterios);
}

// Busca os indicadores na API e mostra na tela (ou mostra o erro)
async function carregarDashboard() {
  esconderErro();

  let resposta;
  try {
    // criarCabecalhos() (sessao.js) envia o id de quem está logado para a API conferir o perfil
    resposta = await fetch(montarUrlDashboard(), { headers: criarCabecalhos() });
  } catch (erro) {
    // fetch só cai aqui quando nem chegou no servidor (API desligada, endereço errado...)
    console.error(erro);
    mostrarErro("Não foi possível conectar com a API. Confira se o servidor está rodando (npm start) e se o Oracle está ligado no Docker.");
    return;
  }

  let dados = null;
  try {
    dados = await resposta.json();
  } catch {
    // a resposta não veio em JSON; trata como erro abaixo
  }

  if (!resposta.ok || dados === null) {
    const mensagem = dados && dados.message ? dados.message : "a API respondeu de um jeito inesperado.";
    mostrarErro(`Erro ${resposta.status}: ${mensagem}`);
    return;
  }

  atualizarDashboard(dados);
}

// Mostra no topo o perfil e as iniciais de quem fez login ("Carla Mendes" -> "CM")
function mostrarUsuarioNoTopo(usuario) {
  const badge = document.getElementById("badge-perfil");
  badge.textContent = usuario.perfil;
  badge.classList.add(CLASSE_PERFIL[usuario.perfil] || "membro");

  const avatar = document.getElementById("avatar-usuario");
  avatar.textContent = usuario.nome.split(" ").slice(0, 2).map(parte => parte[0]).join("").toUpperCase();
  avatar.title = usuario.nome;
}

// exibirLogin() (sessao.js) devolve quem está logado ou manda para a tela de login
let usuarioLogado = exibirLogin();
if (usuarioLogado && usuarioLogado.usuario) {
  usuarioLogado = usuarioLogado.usuario; // o login pode ter guardado { message, usuario }
}
if (usuarioLogado) {
  mostrarUsuarioNoTopo(usuarioLogado);
  carregarDashboard();
}
