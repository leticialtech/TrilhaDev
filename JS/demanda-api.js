/*
  Autor: Luísa Moraes Miguel
  RA: 26000274
  Arquivo: demanda-api.js
  Descrição: Integração das telas de Cadastro e Edição de Demanda com a API
  (Reunião 5). Carrega projetos e responsáveis do banco, preenche o formulário
  na edição, envia POST /demandas (cadastro) ou PUT /demandas/:id (edição),
  muda o status pelo PATCH /demandas/:id/status (ciclo de vida e cancelamento)
  e mostra na tela os erros retornados pela API.
  Aviso de sucesso e acesso direto pela URL (26/11) e responsáveis só do projeto (27/11)
  - Letícia Leme Medeiros, RA 26001789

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

  // Ciclo de vida do status (item 2.2.4): para cada status, para onde a demanda pode ir.
  // É o mesmo que o servidor usa (permissoes.ts); aqui serve só para mostrar no select
  // as opções que fazem sentido. Quem decide de verdade é a API, que confere de novo.
  const PROXIMOS_STATUS = {
    'Aberta':       ['Em andamento', 'Cancelada'],
    'Em andamento': ['Em revisão', 'Cancelada'],
    'Em revisão':   ['Concluída', 'Em andamento', 'Cancelada'],
    'Concluída':    [],
    'Cancelada':    []
  };

  // Guardados em variáveis para reutilizar depois de carregados.
  let projetos = [];
  let demandaCarregada = null; // demanda como veio do banco (status e responsável atuais)

  // ---------- USUÁRIO LOGADO ----------

  // exibirLogin() (do sessao.js) devolve o usuário logado e, se não houver ninguém
  // logado, já redireciona para o login. Nesse caso paramos o script aqui.
  let usuario = exibirLogin();
  if (!usuario) { return; }

  // Se o login tiver guardado a resposta inteira da API ({ message, usuario }),
  // usamos o usuário que está dentro dela.
  if (usuario.usuario) { usuario = usuario.usuario; }

  // Acesso direto pela URL: o Membro da Equipe não cadastra nem edita (escopo 2.1.3).
  // Volta para a tela anterior com um aviso. A API também bloqueia (403).
  if (usuario.perfil !== 'Administrador' && usuario.perfil !== 'Líder de Projeto') {
    const acao = emEdicao ? 'editar' : 'cadastrar';
    if (typeof voltarComAviso === 'function') {
      voltarComAviso('Seu perfil não pode ' + acao + ' demandas',
        'Só o Administrador e o Líder de Projeto podem ' + acao + ' demandas.');
    } else {
      location.replace(PAGINA_LISTAGEM);
    }
    return;
  }

  // Depois da barreira acima só chegam Administrador e Líder de Projeto, então isto é
  // sempre falso. Foi mantido para os trechos do status continuarem seguindo as regras
  // do servidor (permissoes.ts) caso a barreira mude.
  const ehMembro = usuario.perfil === 'Membro da Equipe';

  // Preenche o badge de perfil e as iniciais do avatar com o usuário real
  // (antes esses dados eram fixos no HTML). Está num try/catch para que um dado
  // faltando aqui NUNCA impeça o carregamento dos projetos mais abaixo.
  try {
    const badge = document.getElementById('badge-perfil');
    if (badge && usuario.perfil) {
      badge.textContent = usuario.perfil;
      badge.classList.add(CLASSE_PERFIL[usuario.perfil] || 'membro');
    }
    const avatar = document.getElementById('avatar-usuario');
    if (avatar && usuario.nome) {
      // Pega a primeira letra dos dois primeiros nomes (ex.: "Carla Mendes" -> "CM").
      avatar.textContent = usuario.nome.split(' ').slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase();
    }
  } catch (e) {
    console.error('Não foi possível preencher o perfil do usuário:', e);
  }

  // ---------- COMUNICAÇÃO COM A API ----------

  // Função única para todas as chamadas: manda o JSON e o cabeçalho usuario-id (o mesmo do sessao.js)
  // e transforma qualquer erro em uma exceção com a mensagem a ser mostrada na tela.
  async function chamarApi(caminho, opcoes) {
    let resposta;
    try {
      resposta = await fetch(API_URL + caminho, Object.assign({
        headers: { 'Content-Type': 'application/json', 'usuario-id': String(usuario.id) }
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
  // Aceita a resposta como lista direta ([...]) ou dentro de um objeto ({ projetos: [...] })
  // e os nomes de campo em minúsculas (id, nome) ou maiúsculas (ID, NOME, como o Oracle devolve).
  async function carregarProjetos() {
    const resposta = await chamarApi('/projetos');
    const lista = Array.isArray(resposta) ? resposta : ((resposta && resposta.projetos) || []);

    projetos = lista.map(function (p) {
      return { id: p.id !== undefined ? p.id : p.ID, nome: p.nome !== undefined ? p.nome : p.NOME };
    });

    const select = document.getElementById('projeto');
    select.innerHTML = '';

    // Sem projetos cadastrados: avisa em vez de deixar o select vazio.
    if (projetos.length === 0) {
      select.innerHTML = '<option value="">Nenhum projeto cadastrado</option>';
      return;
    }

    select.innerHTML = '<option value="">Selecione um projeto</option>';
    projetos.forEach(function (p) {
      const op = document.createElement('option');
      op.value = p.id;
      op.textContent = p.nome;
      select.appendChild(op);
    });
  }

  // Monta o select de responsável só com as pessoas do projeto (GET /usuarios?projeto=X).
  // Sem projeto escolhido, o select fica desativado.
  // manterId/manterNome (edição): se o responsável atual não estiver na lista, continua aparecendo.
  async function carregarResponsaveis(projetoId, manterId, manterNome) {
    const select = document.getElementById('responsavel');
    if (!projetoId) {
      select.innerHTML = '<option value="">— Escolha o projeto primeiro —</option>';
      select.disabled = true;
      return [];
    }

    const lista = await chamarApi('/usuarios?projeto=' + encodeURIComponent(projetoId));
    select.innerHTML = '<option value="">— Sem responsável definido —</option>';
    lista.forEach(function (u) {
      const op = document.createElement('option');
      op.value = u.id;
      op.textContent = u.nome;
      select.appendChild(op);
    });
    if (manterId && !lista.some(function (u) { return u.id === manterId; })) {
      const op = document.createElement('option');
      op.value = manterId;
      op.textContent = (manterNome || 'Responsável atual') + ' (não participa do projeto)';
      select.appendChild(op);
    }
    select.value = manterId ? String(manterId) : '';
    select.disabled = false;
    return lista;
  }

  // Texto pequeno embaixo do select de responsável (some quando o texto é vazio)
  function avisoResponsavel(texto) {
    const select = document.getElementById('responsavel');
    let span = document.getElementById('ajuda-responsavel');
    if (!span) {
      span = document.createElement('span');
      span.id = 'ajuda-responsavel';
      span.className = 'ajuda aviso';  // texto laranja, o mesmo estilo de aviso do formulário
      select.after(span);
    }
    span.textContent = texto;
    span.style.display = texto ? '' : 'none';
  }

  // Trocou o projeto: recarrega os responsáveis. Se a pessoa escolhida não for do
  // projeto novo, o campo volta para "Sem responsável" e aparece o aviso.
  document.getElementById('projeto').addEventListener('change', async function () {
    const select = document.getElementById('responsavel');
    const escolhidoId = select.value ? Number(select.value) : null;
    const escolhidoNome = escolhidoId ? select.options[select.selectedIndex].textContent : '';
    avisoResponsavel('');
    try {
      const lista = await carregarResponsaveis(this.value);
      if (escolhidoId && lista.some(function (u) { return u.id === escolhidoId; })) {
        select.value = String(escolhidoId);
      } else if (escolhidoId) {
        avisoResponsavel(escolhidoNome.replace(' (não participa do projeto)', '') +
          ' não participa deste projeto. Escolha outro responsável ou deixe em branco.');
      }
    } catch (erro) {
      console.error(erro);
      mostrarMensagem(erro.message, 'erro');
    }
  });

  // ---------- EDIÇÃO: STATUS ----------

  // Lista os status que ESTE usuário pode escolher a partir do status atual da demanda
  // (sem contar o atual). Segue as regras do servidor (permissoes.ts):
  // - Administrador e Líder de Projeto: todo o ciclo de vida, inclusive cancelar;
  // - Membro da Equipe: só nas demandas em que é o responsável, de Aberta para
  //   Em andamento e de Em andamento para Em revisão (não cancela).
  function statusPermitidos(demanda) {
    const proximos = PROXIMOS_STATUS[demanda.status] || [];
    if (!ehMembro) { return proximos; }

    if (Number(demanda.responsavelId) !== Number(usuario.id)) { return []; }
    return proximos.filter(function (novo) {
      return (demanda.status === 'Aberta' && novo === 'Em andamento') ||
             (demanda.status === 'Em andamento' && novo === 'Em revisão');
    });
  }

  // Monta o select de status: o status atual mais os que podem ser escolhidos.
  // Se não houver nenhuma opção a mais, o select fica desabilitado (só mostra o atual).
  // Também pinta a faixa do card com a cor do status atual.
  function montarStatus(demanda) {
    const select = document.getElementById('status');
    const permitidos = statusPermitidos(demanda);
    select.innerHTML = '';

    [demanda.status].concat(permitidos).forEach(function (s) {
      const op = document.createElement('option');
      op.value = s;
      op.textContent = s;
      select.appendChild(op);
    });
    select.value = demanda.status;
    select.disabled = permitidos.length === 0;

    // Mensagem de ajuda conforme a situação.
    const ajuda = select.parentElement.querySelector('.ajuda');
    if (ajuda) {
      if (demanda.status === 'Concluída' || demanda.status === 'Cancelada') {
        ajuda.textContent = 'Uma demanda ' + demanda.status.toLowerCase() + ' não muda mais de status.';
      } else if (permitidos.length === 0) {
        ajuda.textContent = 'Você não tem permissão para mudar o status desta demanda.';
      } else {
        ajuda.textContent = 'Só aparecem os status permitidos a partir do atual. Escolha "Cancelada" para cancelar a demanda.';
      }
    }

    // A faixa colorida do card acompanha o status real da demanda.
    const card = document.querySelector('.card[class*="status-"]');
    if (card) { card.className = 'card ' + CLASSE_STATUS[demanda.status]; }
  }

  // Membro da Equipe não edita os dados: desabilita todos os campos, menos o status.
  function bloquearDadosParaMembro() {
    formulario.querySelectorAll('input, select, textarea').forEach(function (campo) {
      if (campo.id !== 'status') { campo.disabled = true; }
    });
    mostrarMensagem('Seu perfil pode alterar apenas o status desta demanda.', 'sucesso');
  }

  // ---------- EDIÇÃO: CARREGAR A DEMANDA ----------

  // Busca a demanda (GET /demandas/:id) e preenche todos os campos do formulário.
  async function preencherFormulario() {
    const d = await chamarApi('/demandas/' + idDemanda);
    demandaCarregada = d;

    // Campos de texto e selects.
    document.getElementById('titulo').value = d.titulo;
    document.getElementById('descricao').value = d.descricao;
    document.getElementById('projeto').value = d.projetoId;
    await carregarResponsaveis(d.projetoId, d.responsavelId, d.responsavel);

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

    // Monta o select de status (atual + permitidos) e, para o Membro, trava os demais campos.
    montarStatus(d);
    if (ehMembro) { bloquearDadosParaMembro(); }

    // Atualiza o subtítulo com o nome do projeto e o número da demanda.
    const projeto = projetos.find(function (p) { return p.id === d.projetoId; });
    const subtitulo = document.querySelector('.subtitulo');
    if (subtitulo) {
      subtitulo.textContent = 'Projeto: ' + (projeto ? projeto.nome : '-') + ' · Demanda #' + d.id;
    }
  }

  // ---------- ENVIO ----------

  // Lê os valores do formulário e monta o objeto que será enviado à API (cadastro e PUT).
  // O status NÃO vai aqui: no cadastro o servidor cria sempre como "Aberta" e, na edição,
  // o status é mudado por outra rota (PATCH /demandas/:id/status).
  function coletarDados() {
    return {
      titulo: document.getElementById('titulo').value.trim(),
      descricao: document.getElementById('descricao').value.trim(),
      projetoId: Number(document.getElementById('projeto').value),
      tipo: formulario.querySelector('input[name="tipo"]:checked').value,
      prioridade: formulario.querySelector('input[name="prioridade"]:checked').value,
      // Responsável e prazo são opcionais: sem valor, vão como null.
      responsavelId: document.getElementById('responsavel').value ? Number(document.getElementById('responsavel').value) : null,
      prazo: document.getElementById('prazo').value || null
    };
  }

  // Cadastro: POST /demandas. Em caso de sucesso volta para a Listagem, que mostra o
  // aviso de sucesso (JS/aviso.js); em caso de erro mostra a mensagem da API.
  async function cadastrar(botao) {
    botao.disabled = true; // evita clique duplo (e demanda duplicada)
    try {
      const dados = coletarDados();
      await chamarApi('/demandas', { method: 'POST', body: JSON.stringify(dados) });
      // Deu certo: guarda o aviso para a Listagem mostrar quando abrir
      // (o typeof evita erro se alguma tela não carregar o aviso.js)
      if (typeof guardarAviso === 'function') {
        guardarAviso('Demanda criada com sucesso', '"' + dados.titulo + '" já está na lista de demandas.');
      }
      window.location.href = PAGINA_LISTAGEM;
    } catch (erro) {
      mostrarMensagem(erro.message, 'erro');
      botao.disabled = false;
    }
  }

  // Edição, em até duas etapas:
  //  1. PUT /demandas/:id para salvar os dados (não vale para o Membro da Equipe);
  //  2. PATCH /demandas/:id/status, só se o status foi trocado no select.
  // Se a etapa 2 falhar depois da 1, avisa que os dados foram salvos mas o status não.
  async function salvarEdicao(botao) {
    const novoStatus = document.getElementById('status').value;
    const statusMudou = demandaCarregada && novoStatus !== demandaCarregada.status;

    // Cancelar é irreversível: pede confirmação antes de enviar qualquer coisa.
    if (statusMudou && novoStatus === 'Cancelada') {
      if (!confirm('Cancelar esta demanda? Ela continuará no histórico, mas não poderá mais mudar de status.')) {
        return;
      }
    }

    botao.disabled = true;
    let dadosSalvos = false;
    try {
      if (!ehMembro) {
        await chamarApi('/demandas/' + idDemanda, { method: 'PUT', body: JSON.stringify(coletarDados()) });
        dadosSalvos = true;
      }
      if (statusMudou) {
        await chamarApi('/demandas/' + idDemanda + '/status', {
          method: 'PATCH',
          body: JSON.stringify({ status: novoStatus })
        });
      }
      // Deu certo: guarda o aviso para a Listagem mostrar quando abrir
      if (typeof guardarAviso === 'function') {
        guardarAviso('Demanda atualizada com sucesso',
          'As alterações em "' + document.getElementById('titulo').value.trim() + '" foram salvas.');
      }
      window.location.href = PAGINA_LISTAGEM;
    } catch (erro) {
      // Mostra na tela erros como 400 (feriado, transição inválida), 403 e 404.
      const aviso = (dadosSalvos && statusMudou) ? 'Os dados foram salvos, mas o status não foi alterado: ' : '';
      mostrarMensagem(aviso + erro.message, 'erro');
      botao.disabled = false;
    }
  }

  // O validacao.js dispara este evento só quando as regras do cliente passaram.
  formulario.addEventListener('formulario-valido', function () {
    const botao = formulario.querySelector('button[type="submit"]');
    if (emEdicao) { salvarEdicao(botao); } else { cadastrar(botao); }
  });

  // ---------- INICIALIZAÇÃO ----------

  // Ao abrir a tela: primeiro os projetos (sozinhos, para nada mais impedir a lista de aparecer);
  // depois os responsáveis e, na edição, a demanda a editar.
  // Qualquer falha aparece na caixa de mensagem da tela e no Console.
  (async function iniciar() {
    try {
      await carregarProjetos();
    } catch (erro) {
      console.error(erro);
      document.getElementById('projeto').innerHTML = '<option value="">Erro ao carregar projetos</option>';
      mostrarMensagem('Não foi possível carregar os projetos: ' + erro.message, 'erro');
    }

    // Cadastro: responsável desativado até escolher o projeto.
    // Edição: os responsáveis do projeto da demanda são carregados no preencherFormulario().
    if (!emEdicao) {
      carregarResponsaveis('');
    }

    // Edição: se a demanda não abrir (outro projeto, não existe...), esconde o formulário
    // e deixa só a mensagem, como na tela de detalhes
    if (emEdicao) {
      try {
        if (!idDemanda) { throw new Error('Demanda não informada. Abra a edição pela Listagem.'); }
        await preencherFormulario();
      } catch (erro) {
        console.error(erro);
        formulario.style.display = 'none';
        const subtitulo = document.querySelector('.subtitulo');
        if (subtitulo) { subtitulo.textContent = 'Demanda indisponível'; }
        mostrarMensagem(erro.message, 'erro');
      }
    }
  })();
})