/*
  Autora: Beatriz Borelli Valadares (Aluna 3) - RA 26001106
  Tela: Listagem de Demandas - Projeto Integrador II - PI-II-TIME12
  Arquivo: listagem_demandas.js
    Reunião 3: validação da busca e dos filtros antes de buscar as demandas.
    Reunião 5: as demandas vêm da API (GET /demandas), que lê do banco Oracle,
    com busca, filtros e ordenação. As mensagens de erro da API aparecem na tela.
  Como a tela funciona:
    - os botões de status do topo são um filtro: clicar mostra só aquele status,
      clicar de novo tira o filtro;
    - o botão "Limpar filtros" só aparece quando tem algum filtro escolhido
      e volta tudo ao normal com um clique;
    - cada mudança (digitar, escolher um filtro, clicar num status) valida os campos
      e, se estiver tudo certo, busca a lista de novo na API.
  DEPENDE DO sessao.js (Sabrina): usa API_URL, exibirLogin(), criarCabecalhos() e logout().
  O sessao.js precisa ser carregado ANTES deste arquivo no HTML.
*/

// Classe do CSS de cada perfil (cores da identidade visual do PI),
// usada no badge do topo e nos avatares dos responsáveis.
function classePerfil(perfil) {
  const classes = {
    'Administrador': 'administrador',
    'Líder de Projeto': 'gerente',
    'Membro da Equipe': 'funcionario'
  };
  return classes[perfil] || 'funcionario';
}

// Pinta o badge de perfil com a cor certa (identidade visual do PI)
function atualizarCorBadge(badge) {
  badge.className = 'badge-perfil ' + classePerfil(badge.textContent.trim());
}

// Espera o HTML carregar inteiro antes de procurar os elementos.
document.addEventListener('DOMContentLoaded', function () {

  // Sem usuário logado, o exibirLogin() (sessao.js) manda para o login e a tela para aqui.
  const usuarioLogado = exibirLogin();
  if (!usuarioLogado) {
    return;
  }

  // Pega cada elemento da tela pelo id do HTML.
  const campoBusca = document.getElementById('busca');
  const filtroTipo = document.getElementById('filtroTipo');
  const filtroPrioridade = document.getElementById('filtroPrioridade');
  const filtroOrdenar = document.getElementById('ordenar');
  const corpoTabela = document.getElementById('corpoTabela');
  const semResultado = document.getElementById('semResultado');
  const erroBusca = document.getElementById('erroBusca');
  const botaoLimpar = document.getElementById('limparFiltros');

  // Valores que o sistema aceita, conforme o escopo do PI2.
  const TIPOS_VALIDOS = ['Tarefa', 'Defeito', 'Melhoria', 'Documentação'];
  const PRIORIDADES_VALIDAS = ['Crítica', 'Alta', 'Média', 'Baixa'];
  const STATUS_VALIDOS = ['Aberta', 'Em andamento', 'Em revisão', 'Concluída', 'Cancelada'];
  // Tamanho máximo da busca (o mesmo do maxlength do HTML).
  const BUSCA_MAX = 100;

  // Botões de status do topo (filtro). "" = nenhum status escolhido (mostra todos).
  const botoesStatus = document.querySelectorAll('.status-pill-filtro');
  let statusSelecionado = '';

  // Mostra quem está logado no topo da página (perfil e iniciais do nome).
  const badgePerfil = document.getElementById('badgePerfil');
  const avatarTopo = document.getElementById('avatarTopo');
  if (badgePerfil) {
    badgePerfil.textContent = usuarioLogado.perfil;
    atualizarCorBadge(badgePerfil);
  }
  if (avatarTopo) { avatarTopo.textContent = iniciais(usuarioLogado.nome); }

  // Confere se a busca e os filtros estão válidos.
  // Devolve true (válido) ou false (inválido) e escreve a mensagem de erro na tela.
  function validar() {
    const termo = campoBusca.value;

    // Regra 1: não pode ter só espaços.
    if (termo.length > 0 && termo.trim() === '') {
      erroBusca.textContent = 'A busca não pode conter apenas espaços.';
      return false;
    }

    // Regra 2: não pode passar do tamanho máximo.
    if (termo.length > BUSCA_MAX) {
      erroBusca.textContent = 'A busca deve ter no máximo ' + BUSCA_MAX + ' caracteres.';
      return false;
    }

    // Regra 3: o tipo escolhido precisa estar na lista (vazio = sem filtro).
    if (filtroTipo.value !== '' && !TIPOS_VALIDOS.includes(filtroTipo.value)) {
      erroBusca.textContent = 'Tipo de demanda inválido.';
      return false;
    }

    // Regra 4: a prioridade escolhida também.
    if (filtroPrioridade.value !== '' && !PRIORIDADES_VALIDAS.includes(filtroPrioridade.value)) {
      erroBusca.textContent = 'Prioridade inválida.';
      return false;
    }

    // Regra 5: o status escolhido também precisa ser um dos previstos no escopo.
    if (statusSelecionado !== '' && !STATUS_VALIDOS.includes(statusSelecionado)) {
      erroBusca.textContent = 'Status inválido.';
      return false;
    }

    // Passou em tudo: limpa a mensagem de erro.
    erroBusca.textContent = '';
    return true;
  }

  // Deixa o texto minúsculo e sem acento (usado para montar as classes de cor do CSS).
  function normalizar(texto) {
    return String(texto || '')
      .toLowerCase()
      .normalize('NFD')            // separa a letra do acento: "é" vira "e" + "´"
      .replace(/[̀-ͯ]/g, '')  // apaga os acentos que ficaram separados
      .trim();
  }

  // "Julia Santos" -> "JS"
  function iniciais(nome) {
    const partes = String(nome || '').trim().split(/\s+/);
    const primeira = partes[0] ? partes[0][0] : '';
    const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
    return (primeira + ultima).toUpperCase();
  }

  // "2026-11-15" ou "2026-11-15T10:30:00Z" -> "15/11/26" (vazio vira "—")
  function formatarData(iso) {
    if (!iso) { return '—'; }
    const partes = String(iso).slice(0, 10).split('-');
    return partes[2] + '/' + partes[1] + '/' + partes[0].slice(2);
  }

  // "Em andamento" -> "andamento"; "Em revisão" -> "revisao" (classes do CSS)
  function classeStatus(status) {
    return normalizar(status).replace('em ', '');
  }

  // Cria um elemento com classe e texto. O textContent evita que um texto vindo do banco vire HTML.
  function criar(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) { elemento.className = classe; }
    if (texto !== undefined) { elemento.textContent = texto; }
    return elemento;
  }

  // Cria uma célula <td> com o conteúdo informado.
  function celula(conteudo) {
    const td = document.createElement('td');
    td.appendChild(conteudo);
    return td;
  }

  // Cria uma célula <td> só com texto (classe opcional).
  function celulaTexto(texto, classe) {
    const td = document.createElement('td');
    if (classe) { td.className = classe; }
    td.textContent = texto;
    return td;
  }

  // Monta uma linha da tabela a partir de uma demanda devolvida pela API.
  function criarLinha(d) {
    // A linha recebe a classe do status, que pinta a barrinha colorida da esquerda (CSS)
    const tr = criar('tr', 'status-' + classeStatus(d.status));

    // Título e tipo

    tr.appendChild(celula(criar('span', 'titulo-demanda', d.titulo)));
    tr.appendChild(celula(criar('span', 'tag-tipo', d.tipo)));

    // Prioridade: bolinha + texto, na cor da prioridade (ex.: classe "prioridade critica")
    const prioridade = criar('span', 'prioridade ' + normalizar(d.prioridade));
    prioridade.appendChild(criar('span', 'ponto'));
    prioridade.appendChild(document.createTextNode(d.prioridade));
    tr.appendChild(celula(prioridade));

    // Status: etiqueta arredondada (badge) na cor do status
    const status = criar('span', 'status-badge ' + classeStatus(d.status));
    status.appendChild(criar('span', 'ponto'));
    status.appendChild(document.createTextNode(d.status));
    tr.appendChild(celula(status));

    // Projeto
    tr.appendChild(celulaTexto(d.projeto));

    // Responsável: avatar com as iniciais, na cor do perfil dele; ou "Sem responsável"

    if (d.responsavel) {
      const responsavel = criar('span', 'responsavel');
      responsavel.appendChild(criar('span', 'avatar-mini ' + classePerfil(d.responsavelPerfil), iniciais(d.responsavel)));
      responsavel.appendChild(document.createTextNode(' ' + d.responsavel));
      tr.appendChild(celula(responsavel));
    } else {
      tr.appendChild(celula(criar('span', 'sem-responsavel', 'Sem responsável')));
    }

    // Data de criação e prazo, no formato dd/mm/aa
    tr.appendChild(celulaTexto(formatarData(d.dataCriacao), 'data-cell'));
    tr.appendChild(celulaTexto(formatarData(d.prazo), 'data-cell'));

    // Links: "Ver detalhes" para todos; "Editar" só para Administrador e Líder de Projeto.
    const tdAcoes = document.createElement('td');
    const linkDetalhes = criar('a', 'link-detalhes', 'Ver detalhes');
    linkDetalhes.href = 'detalhes_demanda.html?id=' + d.id;
    tdAcoes.appendChild(linkDetalhes);
    if (usuarioLogado.perfil !== 'Membro da Equipe') {
      const linkEditar = criar('a', 'link-detalhes', 'Editar');
      linkEditar.href = 'edicaodemanda.html?id=' + d.id;
      tdAcoes.appendChild(linkEditar);
    }
    tr.appendChild(tdAcoes);

    return tr;
  }

  // Desenha a tabela com a lista recebida (apaga as linhas fixas que estavam no HTML).
  function mostrarLista(lista) {
    corpoTabela.innerHTML = '';
    lista.forEach(function (demanda) {
      corpoTabela.appendChild(criarLinha(demanda));
    });
    semResultado.style.display = lista.length === 0 ? 'block' : 'none';
  }

  // Busca na API (GET /demandas) com a busca, os filtros e a ordenação escolhidos.
  async function carregarDemandas() {
    // Monta o final da URL só com o que foi escolhido.
    // Exemplo: busca "login" + status Aberta -> /demandas?busca=login&status=Aberta
    const parametros = new URLSearchParams();
    if (campoBusca.value.trim() !== '') { parametros.set('busca', campoBusca.value.trim()); }
    if (statusSelecionado !== '') { parametros.set('status', statusSelecionado); }
    if (filtroTipo.value !== '') { parametros.set('tipo', filtroTipo.value); }
    if (filtroPrioridade.value !== '') { parametros.set('prioridade', filtroPrioridade.value); }
    if (filtroOrdenar && filtroOrdenar.value !== '') { parametros.set('ordenar', filtroOrdenar.value); }

    try {
      // API_URL e criarCabecalhos() vêm do sessao.js
      const resposta = await fetch(API_URL + '/demandas?' + parametros.toString(), {
        headers: criarCabecalhos()
      });
      const resultado = await resposta.json(); // lista de demandas ou { message: "erro" }

      if (resposta.status === 401) {
        logout(); // sessão inválida: volta para o login
        return;
      }
      if (!resposta.ok) {
        erroBusca.textContent = resultado.message; // mostra o erro da API na tela
        corpoTabela.innerHTML = ''; // não deixa dados antigos na tela
        semResultado.style.display = 'none'; // só a mensagem de erro aparece
        return;
      }

      erroBusca.textContent = '';
      mostrarLista(resultado);
    } catch (erro) {
      // Cai aqui quando nem chegou resposta (API desligada ou sem internet)
      erroBusca.textContent = 'Não foi possível conectar ao servidor. Verifique se a API está rodando.';
      corpoTabela.innerHTML = ''; // não deixa dados antigos na tela
      semResultado.style.display = 'none'; // só a mensagem de erro aparece
    }
  }

  // Responde se tem algum filtro, busca ou ordenação escolhidos.
  function temFiltroAtivo() {
    return campoBusca.value !== '' || filtroTipo.value !== '' ||
           filtroPrioridade.value !== '' || (filtroOrdenar && filtroOrdenar.value !== '') ||
           statusSelecionado !== '';
  }

  // Mostra o botão "Limpar filtros" só quando ele tem o que limpar.
  function atualizarBotaoLimpar() {
    if (botaoLimpar) { botaoLimpar.hidden = !temFiltroAtivo(); }
  }

  // Volta tudo para o padrão: sem busca, sem filtros, sem ordenação e sem status escolhido.
  function limparFiltros() {
    campoBusca.value = '';
    filtroTipo.value = '';
    filtroPrioridade.value = '';
    if (filtroOrdenar) { filtroOrdenar.value = ''; }
    statusSelecionado = '';
    botoesStatus.forEach(function (botao) {
      botao.classList.remove('ativo');
      botao.setAttribute('aria-pressed', 'false');
    });
    atualizar();
  }

  // Valida primeiro; só consulta a API se estiver tudo válido.
  function atualizar() {
    atualizarBotaoLimpar();
    if (validar()) {
      carregarDemandas();
    }
  }

  // A busca espera o usuário parar de digitar (300 ms) para não chamar a API a cada letra.
  let temporizador;
  campoBusca.addEventListener('input', function () {
    clearTimeout(temporizador);
    temporizador = setTimeout(atualizar, 300);
  });
  filtroTipo.addEventListener('change', atualizar);
  filtroPrioridade.addEventListener('change', atualizar);
  if (filtroOrdenar) { filtroOrdenar.addEventListener('change', atualizar); }

  // Botões de status: clicar escolhe o status; clicar no mesmo de novo tira o filtro.
  botoesStatus.forEach(function (botao) {
    botao.addEventListener('click', function () {
      const status = botao.dataset.status;
      statusSelecionado = (statusSelecionado === status) ? '' : status;

      // Destaca só o botão escolhido (classe "ativo" no CSS) e avisa o leitor de tela.
      botoesStatus.forEach(function (outro) {
        const ativo = outro.dataset.status === statusSelecionado;
        outro.classList.toggle('ativo', ativo);
        outro.setAttribute('aria-pressed', ativo ? 'true' : 'false');
      });

      atualizar();
    });
  });

  // Botão "Limpar filtros"
  if (botaoLimpar) { botaoLimpar.addEventListener('click', limparFiltros); }

  // Primeira carga da tela.
  atualizar();
});