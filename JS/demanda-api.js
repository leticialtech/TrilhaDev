/*
  Autor: Luísa Moraes Miguel
  RA: 26000274
  Arquivo: demanda-api.js
  Descrição: Integração das telas de Cadastro e Edição de Demanda com a API
  (Reunião 5). Carrega projetos e responsáveis do banco, preenche o formulário
  na edição, envia POST /demandas (cadastro) ou PUT /demandas/:id (edição),
  e mostra na tela os erros retornados pela API.

  DEPENDE DO sessao.js (Sabrina): usa obterUsuarioLogado(), exibirLogin(),
  criarCabecalhos() e a constante API_URL definidos lá. Por isso o sessao.js
  precisa ser carregado ANTES deste arquivo no HTML.
  A API devolve erros no formato { "message": "..." } (como em rotas/login.ts).
*/

// Espera o HTML carregar antes de procurar os elementos da página.
document.addEventListener('DOMContentLoaded', function () {

  // ---------- CONFIGURAÇÕES ----------

  // O endereço da API (API_URL) vem do sessao.js. Aqui ficam só as páginas
  // para onde redirecionar (todas na pasta HTML).
  const PAGINA_LOGIN = 'login.html';
  const PAGINA_LISTAGEM = 'listagem_demandas.html';

  const formulario = document.querySelector('.formulario');
  if (!formulario) { return; }

  // Se existir o select de status, a tela é a de EDIÇÃO; o id da demanda vem na URL (?id=4).
  const emEdicao = !!document.getElementById('status');
  const idDemanda = new URLSearchParams(window.location.search).get('id');

  // Classe CSS da faixa colorida do card para cada status (identidade visual).
  const CLASSE_STATUS = {
    'Aberta': 'status-aberta', 'Em andamento': 'status-andamento',
    'Em revisão': 'status-revisao', 'Concluída': 'status-concluida',
    'Cancelada': 'status-cancelada'
  };

  // Classe CSS do badge de cada perfil de usuário.
  const CLASSE_PERFIL = {
    'Administrador': 'administrador', 'Líder de Projeto': 'lider', 'Membro da Equipe': 'membro'
  };

  // Guardados em variáveis para reutilizar depois de carregados.
  let projetos = [];

  // ---------- USUÁRIO LOGADO ----------

  // exibirLogin() (do sessao.js) devolve o usuário logado e, se não houver ninguém
  // logado, já redireciona para o login. Nesse caso paramos o script aqui.
  const usuario = exibirLogin();
  if (!usuario) { return; }

  // Preenche o badge de perfil e as iniciais do avatar com o usuário real
  // (antes esses dados eram fixos no HTML).
  const badge = document.getElementById('badge-perfil');
  if (badge) {
    badge.textContent = usuario.perfil;
    badge.classList.add(CLASSE_PERFIL[usuario.perfil] || 'membro');
  }
  const avatar = document.getElementById('avatar-usuario');
  if (avatar) {
    // Pega a primeira letra dos dois primeiros nomes (ex.: "Carla Mendes" -> "CM").
    avatar.textContent = usuario.nome.split(' ').slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase();
  }

  // ---------- COMUNICAÇÃO COM A API ----------

  // Função única para todas as chamadas: usa criarCabecalhos() (sessao.js), que manda o JSON e o usuario-id
  // e transforma qualquer erro em uma exceção com a mensagem a ser mostrada na tela.
  async function chamarApi(caminho, opcoes) {
    let resposta;
    try {
      resposta = await fetch(API_URL + caminho, Object.assign({
        headers: criarCabecalhos()
      }, opcoes));
    } catch (e) {
      // fetch só falha assim quando o servidor está desligado ou inacessível.
      throw new Error('Não foi possível conectar ao servidor. Verifique se a API está rodando.');
    }

    // Tenta ler o corpo como JSON (algumas respostas podem vir sem corpo).
    let corpo = null;
    try { corpo = await resposta.json(); } catch (e) { /* resposta sem corpo */ }

    // 401: sessão inválida, volta para o login.
    if (resposta.status === 401) {
      window.location.href = PAGINA_LOGIN;
      throw new Error((corpo && corpo.message) || 'Sessão inválida. Faça login novamente.');
    }
    // Outros erros (400, 403, 404...): usa a mensagem que a API enviou.
    if (!resposta.ok) {
      throw new Error((corpo && corpo.message) || 'Erro ' + resposta.status);
    }
    return corpo;
  }

  // Mostra uma caixa de mensagem (erro ou sucesso) acima do formulário,
  // para o usuário ver o que a API respondeu (e não só no console).
  function mostrarMensagem(texto, tipo) {
    let caixa = document.getElementById('mensagem-api');
    if (!caixa) {
      caixa = document.createElement('div');
      caixa.id = 'mensagem-api';
      formulario.insertAdjacentElement('beforebegin', caixa);
    }
    caixa.className = 'mensagem-api ' + (tipo || 'erro');
    caixa.textContent = texto;
    window.scrollTo(0, 0);
  }

  // ---------- LISTAS VINDAS DO BANCO ----------

  // Busca os projetos (GET /projetos) e monta as opções do select de projeto.
  async function carregarProjetos() {
    projetos = await chamarApi('/projetos');
    const select = document.getElementById('projeto');
    select.innerHTML = '<option value="">Selecione um projeto</option>';
    projetos.forEach(function (p) {
      const op = document.createElement('option');
      op.value = p.id;
      op.textContent = p.nome;
      select.appendChild(op);
    });
  }

  // Busca os usuários (GET /usuarios) e monta as opções do select de responsável.
  async function carregarResponsaveis() {
    const lista = await chamarApi('/usuarios');
    const select = document.getElementById('responsavel');
    select.innerHTML = '<option value="">— Sem responsável definido —</option>';
    lista.forEach(function (u) {
      const op = document.createElement('option');
      op.value = u.id;
      op.textContent = u.nome;
      select.appendChild(op);
    });
  }

  // ---------- EDIÇÃO: CARREGAR A DEMANDA ----------

  // Mostra o status ATUAL da demanda (somente leitura) e pinta a faixa do card com a cor dele.
  // Mudar o status (ciclo de vida) e cancelar são outras funcionalidades do sistema,
  // por isso aqui o campo fica desabilitado e o status não é enviado no PUT.
  function mostrarStatus(status) {
    const select = document.getElementById('status');
    select.innerHTML = '';
    const op = document.createElement('option');
    op.value = status;
    op.textContent = status;
    select.appendChild(op);
    select.value = status;

    // A faixa colorida do card acompanha o status real da demanda.
    const card = document.querySelector('.card[class*="status-"]');
    if (card) { card.className = 'card ' + CLASSE_STATUS[status]; }
  }

  // Busca a demanda (GET /demandas/:id) e preenche todos os campos do formulário.
  async function preencherFormulario() {
    const d = await chamarApi('/demandas/' + idDemanda);

    // Campos de texto e selects.
    document.getElementById('titulo').value = d.titulo;
    document.getElementById('descricao').value = d.descricao;
    document.getElementById('projeto').value = d.projetoId;
    document.getElementById('responsavel').value = d.responsavelId || '';

    // Prazo no formato AAAA-MM-DD; guarda o original para o validacao.js
    // só acusar "data no passado" se o usuário mudar o prazo.
    const prazo = d.prazo ? String(d.prazo).slice(0, 10) : '';
    document.getElementById('prazo').value = prazo;
    document.getElementById('prazo').dataset.original = prazo;

    // Marca os rádios de tipo e prioridade correspondentes à demanda.
    const tipo = formulario.querySelector('input[name="tipo"][value="' + d.tipo + '"]');
    if (tipo) { tipo.checked = true; }
    const prio = formulario.querySelector('input[name="prioridade"][value="' + d.prioridade + '"]');
    if (prio) { prio.checked = true; }

    // Mostra o status atual (somente leitura).
    mostrarStatus(d.status);

    // Atualiza o subtítulo com o nome do projeto e o número da demanda.
    const projeto = projetos.find(function (p) { return p.id === d.projetoId; });
    const subtitulo = document.querySelector('.subtitulo');
    if (subtitulo) {
      subtitulo.textContent = 'Projeto: ' + (projeto ? projeto.nome : '-') + ' · Demanda #' + d.id;
    }
  }

  // ---------- ENVIO ----------

  // Lê os valores do formulário e monta o objeto que será enviado à API.
  function coletarDados() {
    const dados = {
      titulo: document.getElementById('titulo').value.trim(),
      descricao: document.getElementById('descricao').value.trim(),
      projetoId: Number(document.getElementById('projeto').value),
      tipo: formulario.querySelector('input[name="tipo"]:checked').value,
      prioridade: formulario.querySelector('input[name="prioridade"]:checked').value,
      // Responsável e prazo são opcionais: sem valor, vão como null.
      responsavelId: document.getElementById('responsavel').value ? Number(document.getElementById('responsavel').value) : null,
      prazo: document.getElementById('prazo').value || null
    };
    // O status NÃO é enviado: no cadastro o servidor cria sempre como "Aberta"
    // e na edição ele não é alterado por esta tela.
    return dados;
  }

  // Envia os dados: POST /demandas no cadastro, PUT /demandas/:id na edição.
  // Em caso de sucesso volta para a Listagem; em caso de erro mostra a mensagem da API.
  async function enviar(dados, botao) {
    // Desativa o botão para evitar clique duplo (e demanda duplicada).
    botao.disabled = true;
    try {
      await chamarApi(emEdicao ? '/demandas/' + idDemanda : '/demandas', {
        method: emEdicao ? 'PUT' : 'POST',
        body: JSON.stringify(dados)
      });
      window.location.href = PAGINA_LISTAGEM;
    } catch (erro) {
      // Mostra na tela erros como 400 (ex.: prazo em feriado, transição inválida), 403 e 404.
      mostrarMensagem(erro.message, 'erro');
      botao.disabled = false;
    }
  }

  // O validacao.js dispara este evento só quando as regras do cliente passaram.
  formulario.addEventListener('formulario-valido', function () {
    enviar(coletarDados(), formulario.querySelector('button[type="submit"]'));
  });

  // ---------- INICIALIZAÇÃO ----------

  // Ao abrir a tela: carrega as listas do banco e, na edição, a demanda a editar.
  // Qualquer falha aparece na caixa de mensagem da tela.
  (async function iniciar() {
    try {
      await carregarProjetos();
      await carregarResponsaveis();
      if (emEdicao) {
        if (!idDemanda) { throw new Error('Demanda não informada. Abra a edição pela Listagem.'); }
        await preencherFormulario();
      }
    } catch (erro) {
      mostrarMensagem(erro.message, 'erro');
    }
  })();
});