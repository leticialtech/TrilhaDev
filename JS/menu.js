/*
  Script: Menu lateral (o mesmo em todas as telas internas)
  Autora: Letícia Leme Medeiros - RA 26001789
  Projeto Integrador II - Sistema de Acompanhamento de Demandas

  O menu é montado AQUI, uma vez só, para todas as telas ficarem iguais:
  mesmo nome do sistema, mesmos itens, mesma ordem e mesmos textos.
  Para trocar o nome do sistema ou um item do menu, mude só este arquivo.

  O nome do sistema também aparece nas telas SEM menu (login, cadastro de usuário
  e senha): basta o elemento ter class="nome-sistema" e a tela carregar este arquivo.

  Como usar numa tela:
    1) no <head>, DEPOIS do CSS da tela:
         <link rel="stylesheet" href="../CSS/menu.css">
    2) no HTML, dentro da div .app-shell, antes do <main>:
         <aside class="sidebar" id="menu-lateral" data-ativo="demandas"></aside>
       data-ativo diz qual item fica destacado: dashboard, demandas ou nova-demanda
       (detalhes e edição usam "demandas", porque são telas dentro de Demandas);
    3) no fim do <body>, DEPOIS do sessao.js e ANTES do JS da tela:
         <script src="../JS/menu.js"></script>

  Abrir e fechar (botão de três risquinhos):
    - no computador, o botão recolhe o menu numa faixa estreita e abre de novo.
      A escolha fica guardada no navegador e vale para todas as telas;
    - no celular (até 900px), o menu começa fechado e abre por cima da tela.
      Fecha ao clicar fora dele ou apertar Esc.
*/

// Nome do sistema em duas palavras curtas: a primeira aparece branca e a segunda roxa.
// Para trocar o nome, mude só estas duas linhas.
const NOME_PARTE_BRANCA = "Trilha";
const NOME_PARTE_ROXA = "Dev";

// Nome inteiro ("TrilhaDev"), usado no título da aba do navegador
const NOME_SISTEMA = NOME_PARTE_BRANCA + NOME_PARTE_ROXA;

// Escreve o nome dentro de um elemento: "Trilha" + <span>Dev</span>.
// O CSS deixa o <span> roxo (menu.css no menu, login.css nas telas de login).
function escreverNomeSistema(elemento) {
  const parteRoxa = document.createElement("span");
  parteRoxa.textContent = NOME_PARTE_ROXA;
  elemento.replaceChildren(document.createTextNode(NOME_PARTE_BRANCA), parteRoxa);
}

(function () {
  // Itens do menu, na ordem em que aparecem.
  // "perfis": o item só aparece para esses perfis (o Membro da Equipe não cadastra demandas)
  const ITENS_MENU = [
    { id: "dashboard", texto: "Dashboard", href: "dashboard.html" },
    { id: "demandas", texto: "Demandas", href: "listagem_demandas.html" },
    { id: "nova-demanda", texto: "Nova demanda", href: "cadastrodemanda.html", perfis: ["Administrador", "Líder de Projeto"] }
  ];

  const CHAVE_RECOLHIDO = "menuRecolhido";               // nome usado no localStorage
  const telaPequena = window.matchMedia("(max-width: 900px)");

  // Título da aba, em todas as telas: "Demandas" vira "Demandas · TrilhaDev"
  if (!document.title.includes(NOME_SISTEMA)) {
    document.title = document.title ? document.title + " · " + NOME_SISTEMA : NOME_SISTEMA;
  }

  // Nome do sistema nas telas sem menu (ex.: <h1 class="nome-sistema"> do login)
  document.querySelectorAll(".nome-sistema").forEach(escreverNomeSistema);

  const menu = document.getElementById("menu-lateral");
  if (!menu) {
    return; // tela sem menu (login, cadastro de usuário, senha): acaba aqui
  }

  // Quem está logado (função do sessao.js). O login pode ter guardado { message, usuario }.
  let usuario = typeof obterUsuarioLogado === "function" ? obterUsuarioLogado() : null;
  if (usuario && usuario.usuario) {
    usuario = usuario.usuario;
  }

  // ---------- Monta o conteúdo do menu ----------
  const logo = document.createElement("div");
  logo.className = "logo";
  escreverNomeSistema(logo);

  const nav = document.createElement("nav");
  nav.setAttribute("aria-label", "Menu principal");
  ITENS_MENU.forEach(function (item) {
    if (item.perfis && usuario && !item.perfis.includes(usuario.perfil)) {
      return; // item que esse perfil não usa
    }
    const link = document.createElement("a");
    link.href = item.href;
    link.textContent = item.texto;
    if (item.id === menu.dataset.ativo) {
      link.className = "ativo";
      link.setAttribute("aria-current", "page");
    }
    nav.append(link);
  });

  const botaoSair = document.createElement("button");
  botaoSair.type = "button";
  botaoSair.className = "sair";
  botaoSair.textContent = "Sair";
  botaoSair.addEventListener("click", function () {
    if (typeof logout === "function") {
      logout(); // sessao.js: apaga o usuário logado e volta para o login
    } else {
      localStorage.removeItem("usuarioLogado");
      window.location.href = "login.html";
    }
  });

  menu.replaceChildren(logo, nav, botaoSair);

  // ---------- Botão de abrir e fechar ----------
  // Fica FORA do menu: no celular o menu sai da tela, e o botão precisa continuar visível.
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "botao-menu";
  botao.setAttribute("aria-controls", "menu-lateral");
  for (let i = 0; i < 3; i++) {
    botao.append(document.createElement("span")); // os três risquinhos
  }
  menu.before(botao);

  // Fundo escuro atrás do menu aberto no celular (clicar nele fecha o menu)
  const fundo = document.createElement("div");
  fundo.className = "menu-fundo";
  menu.after(fundo);

  // O localStorage pode estar bloqueado (aba anônima, por exemplo): por isso o try/catch
  function lerRecolhido() {
    try {
      return localStorage.getItem(CHAVE_RECOLHIDO) === "sim";
    } catch (erro) {
      return false;
    }
  }

  function salvarRecolhido(recolhido) {
    try {
      localStorage.setItem(CHAVE_RECOLHIDO, recolhido ? "sim" : "nao");
    } catch (erro) {
      // sem localStorage o menu funciona igual, só não lembra a escolha
    }
  }

  function menuEstaAberto() {
    if (telaPequena.matches) {
      return document.body.classList.contains("menu-aberto");
    }
    return !document.body.classList.contains("menu-recolhido");
  }

  // Atualiza o que leitores de tela e a dica do mouse dizem sobre o botão
  function atualizarBotao() {
    const aberto = menuEstaAberto();
    botao.setAttribute("aria-expanded", String(aberto));
    botao.setAttribute("aria-label", aberto ? "Fechar menu" : "Abrir menu");
    botao.title = aberto ? "Fechar menu" : "Abrir menu";
  }

  function fecharNoCelular() {
    document.body.classList.remove("menu-aberto");
    atualizarBotao();
  }

  botao.addEventListener("click", function () {
    if (telaPequena.matches) {
      document.body.classList.toggle("menu-aberto");
    } else {
      const recolhido = document.body.classList.toggle("menu-recolhido");
      salvarRecolhido(recolhido);
    }
    atualizarBotao();
  });

  fundo.addEventListener("click", fecharNoCelular);

  document.addEventListener("keydown", function (evento) {
    if (evento.key === "Escape" && document.body.classList.contains("menu-aberto")) {
      fecharNoCelular();
      botao.focus();
    }
  });

  // Se a janela mudar de tamanho (computador <-> celular), o menu do celular volta fechado
  telaPequena.addEventListener("change", fecharNoCelular);

  // Estado inicial: no computador, como a pessoa deixou da última vez
  if (lerRecolhido()) {
    document.body.classList.add("menu-recolhido");
  }
  atualizarBotao();

  // A animação só é ligada depois de a tela aparecer;
  // assim o menu não "fecha sozinho" na frente da pessoa ao trocar de tela
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      document.body.classList.add("menu-pronto");
    });
  });
})();
