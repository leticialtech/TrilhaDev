/*
  Autor: Nicolas Marques Linares - Aluno 5
  RA: 24015266
  Arquivo: detalhes_demanda.js
  Tela: Detalhes da Demanda (HTML/detalhes_demanda.html)
  Projeto Integrador II - Reuniao 3: validacoes em JavaScript
                          Reuniao 5: integracao da tela com a API
  Reuniao 5 - gravar status, cancelamento e mostrar o historico (partes 3, 4 e 5):
  Beatriz Borelli Valadares - Aluna 3 - RA 26001106

  O que este arquivo faz:
    1. Carrega a demanda (GET /demandas/:id) e os comentarios
       (GET /demandas/:id/comentarios) e preenche a tela com os dados do banco.
       O id vem do endereco da pagina: detalhes_demanda.html?id=3
    2. Novo comentario (escopo 2.2.6): valida o texto (vazio, minimo e maximo)
       e envia para POST /demandas/:id/comentarios. O comentario so aparece na
       lista depois que a API confirma que ele foi gravado.
       Quem escreveu o comentario pode edita-lo (PUT) ou apaga-lo (DELETE em
       /demandas/:id/comentarios/:idComentario). Os botoes so aparecem nos
       comentarios da propria pessoa, e a API confere de novo (issue #123).
    3. Alterar status e cancelar (escopo 2.2.4, 2.2.8 e 2.1): continuam as
       validacoes da Reuniao 3 (transicoes do ciclo de vida e regras do perfil)
       e, se estiver tudo certo, a mudanca e gravada em PATCH /demandas/:id/status
       (cancelar = mudar para Cancelada). A API confere as mesmas regras de novo.
    4. Historico de alteracoes (escopo 2.2.7): lista as alteracoes da demanda
       (GET /demandas/:id/historico) em frases, do mais recente para o mais antigo.
       A lista e recarregada depois de cada mudanca de status ou cancelamento.
    Toda mensagem de erro da API (400, 401, 403, 404, 500) aparece na tela,
    e nao so no console.

  Usa as funcoes do JS/sessao.js (Sabrina): exibirLogin(), criarCabecalhos() e API_URL.
*/

document.addEventListener('DOMContentLoaded', function () {

  // ===================================================================
  // CONSTANTES DA TELA
  // ===================================================================

  // Os unicos cinco status aceitos pelo sistema (escopo 2.2.3).
  // A chave e o valor usado no <select> e nas classes do CSS; o valor e o nome
  // que a API usa e que aparece na tela.
  const STATUS = {
    aberta:    'Aberta',
    andamento: 'Em andamento',
    revisao:   'Em revisão',
    concluida: 'Concluída',
    cancelada: 'Cancelada'
  };

  // Ciclo de vida da demanda (escopo 2.2.4): para cada status, a lista de
  // status para os quais ele pode ir. Concluida e Cancelada sao finais.
  const TRANSICOES_VALIDAS = {
    aberta:    ['andamento', 'cancelada'],
    andamento: ['revisao', 'cancelada'],
    revisao:   ['concluida', 'andamento', 'cancelada'],
    concluida: [],
    cancelada: []
  };

  // Transicoes que o Membro da Equipe pode fazer (escopo 2.1.3 e 2.2.4),
  // e so nas demandas em que ele e o responsavel.
  // As demais ficam restritas ao Lider de Projeto e ao Administrador.
  const TRANSICOES_MEMBRO = {
    aberta:    ['andamento'],
    andamento: ['revisao']
  };

  // Classe do CSS de cada perfil (cores dos badges e avatares)
  const CLASSE_PERFIL = {
    'Administrador':    'administrador',
    'Líder de Projeto': 'lider',
    'Membro da Equipe': 'membro'
  };

  // Classe do CSS de cada prioridade
  const CLASSE_PRIORIDADE = {
    'Crítica': 'critica',
    'Alta':    'alta',
    'Média':   'media',
    'Baixa':   'baixa'
  };

  // Limites do comentario. O maximo tambem esta no atributo maxlength do HTML;
  // repetimos aqui para mostrar a mensagem certa e para nao depender so do HTML.
  // A API confere os mesmos limites.
  const COMENTARIO_MIN = 5;
  const COMENTARIO_MAX = 500;

  // ===================================================================
  // ELEMENTOS DA PAGINA
  // ===================================================================

  const avisoPagina     = document.getElementById('aviso-pagina');
  const conteudoDemanda = document.getElementById('conteudo-demanda');

  const formComentario      = document.getElementById('form-comentario');
  const campoComentario     = document.getElementById('comentario');
  const erroComentario      = document.getElementById('erro-comentario');
  const contadorCaracteres  = document.getElementById('contador-caracteres');
  const listaComentarios    = document.getElementById('lista-comentarios');
  const contadorComentarios = document.getElementById('contador-comentarios');
  const botaoComentar       = document.getElementById('btn-comentar');

  const formStatus     = document.getElementById('form-status');
  const campoStatus    = document.getElementById('novo-status');
  const erroStatus     = document.getElementById('erro-status');
  const mensagemAcao   = document.getElementById('mensagem-acao');
  const botaoEditar    = document.getElementById('btn-editar');
  const botaoCancelar  = document.getElementById('btn-cancelar');
  const listaHistorico = document.getElementById('lista-historico');

  // ===================================================================
  // INICIO: usuario logado e id da demanda
  // ===================================================================

  // Sem login, o exibirLogin() manda para a tela de login
  const usuario = exibirLogin();
  if (!usuario) {
    return;
  }
  mostrarUsuarioNoTopo(usuario);

  // Le o ?id= do endereco. So aceita numero inteiro positivo (a API confere de novo).
  const textoId = new URLSearchParams(window.location.search).get('id');
  if (!textoId || !/^[1-9][0-9]*$/.test(textoId)) {
    mostrarAvisoPagina('Nenhuma demanda selecionada. Abra os detalhes a partir da listagem de demandas.');
    return;
  }
  const idDemanda = Number(textoId);

  // Dados da demanda que vieram da API (preenchido em carregarDemanda)
  let demanda = null;
  // Status atual como chave do STATUS ('aberta', 'andamento'...)
  let statusAtual = null;

  carregarDemanda();

  // ===================================================================
  // 1. CARREGAR A DEMANDA E OS COMENTARIOS
  // ===================================================================

  async function carregarDemanda() {
    try {
      demanda = await chamarApi('/demandas/' + idDemanda);
    } catch (erro) {
      // 401, 403, 404, API desligada...: a mensagem aparece no lugar da demanda
      mostrarAvisoPagina(erro.message);
      return;
    }

    preencherDemanda(demanda);
    avisoPagina.hidden = true;
    conteudoDemanda.hidden = false;

    carregarComentarios();
    carregarHistorico();
  }
  

  // Coloca cada campo da demanda no seu lugar na tela.
  // Tudo entra com textContent: um texto vindo do banco nunca e executado como HTML.
  function preencherDemanda(d) {
    // Nome do sistema vem do menu.js
    document.title = d.titulo + (typeof NOME_SISTEMA === 'string' ? ' · ' + NOME_SISTEMA : '');

    texto('codigo-demanda', 'DM-' + String(d.id).padStart(4, '0'));
    texto('titulo-demanda', d.titulo);
    texto('texto-descricao', d.descricao);
    texto('tag-tipo', d.tipo);
    texto('info-tipo', d.tipo);
    texto('info-projeto', d.projeto);
    texto('info-criacao', formatarDataHora(d.dataCriacao));
    texto('info-atualizacao', formatarDataHora(d.dataAtualizacao));
    texto('info-prazo', d.prazo ? formatarData(d.prazo) : 'Sem prazo definido');

    // Prioridade: os dois badges (cabecalho e card de informacoes)
    const classePrioridade = CLASSE_PRIORIDADE[d.prioridade] || '';
    preencherBadge('badge-prioridade', 'prioridade ' + classePrioridade, 'Prioridade ' + d.prioridade.toLowerCase());
    preencherBadge('info-prioridade', 'prioridade ' + classePrioridade, d.prioridade);

    // Responsavel: pode estar em branco (escopo 2.2.5)
    const campoResponsavel = document.getElementById('info-responsavel');
    campoResponsavel.textContent = '';
    if (d.responsavel) {
      const caixa = criar('span', 'responsavel');
      caixa.append(criar('span', 'avatar-mini ' + classePerfil(d.responsavelPerfil), iniciais(d.responsavel)), d.responsavel);
      campoResponsavel.append(caixa);
    } else {
      campoResponsavel.textContent = 'Sem responsável';
    }

    // Status e acoes permitidas para o perfil de quem esta logado
    aplicarStatus(chaveDoStatus(d.status));

    if (podeGerenciar()) {
      botaoEditar.href = 'edicaodemanda.html?id=' + d.id;
      botaoEditar.hidden = false;
      botaoCancelar.hidden = false;
    }
  }

  async function carregarComentarios() {
    try {
      const comentarios = await chamarApi('/demandas/' + idDemanda + '/comentarios');
      listaComentarios.textContent = '';
      comentarios.forEach(function (comentario) {
        listaComentarios.append(criarItemComentario(comentario));
      });
      atualizarContadorComentarios();
    } catch (erro) {
      listaComentarios.textContent = '';
      listaComentarios.append(criar('li', 'lista-vazia erro', erro.message));
    }
  }

  // ===================================================================
  // 2. NOVO COMENTARIO
  // ===================================================================

  // Contador de caracteres atualizado enquanto o usuario digita.
  // Tambem apaga a mensagem de erro assim que ele volta a escrever.
  campoComentario.addEventListener('input', function () {
    contadorCaracteres.textContent = campoComentario.value.length + '/' + COMENTARIO_MAX;
    limparErro(campoComentario, erroComentario);
  });

  formComentario.addEventListener('submit', async function (evento) {
    // Impede o envio padrao do formulario: quem decide se pode enviar e a validacao
    evento.preventDefault();

    // trim() remove os espacos do inicio e do fim. Assim, um comentario
    // digitado so com espacos ou quebras de linha conta como vazio.
    const textoComentario = campoComentario.value.trim();

    const problema = validarTextoComentario(textoComentario, 'Escreva o comentário antes de publicar.');
    if (problema) {
      mostrarErro(campoComentario, erroComentario, problema);
      return;
    }

    // Chegou aqui: comentario valido. Envia para a API.
    // O botao fica desativado ate a resposta, para nao gravar o mesmo comentario duas vezes.
    botaoComentar.disabled = true;
    try {
      const novo = await chamarApi('/demandas/' + idDemanda + '/comentarios', {
        method: 'POST',
        body: JSON.stringify({ texto: textoComentario })
      });

      // A API devolve o comentario gravado, com autor e data/hora do servidor.
      // A lista mostra o mais recente primeiro, entao o novo entra no topo.
      const vazio = listaComentarios.querySelector('.lista-vazia');
      if (vazio) {
        vazio.remove();
      }
      listaComentarios.prepend(criarItemComentario(novo));
      atualizarContadorComentarios();

      // Limpa o formulario para um proximo comentario.
      // (o erro e apagado aqui porque o reset() nao dispara o evento 'input')
      formComentario.reset();
      contadorCaracteres.textContent = '0/' + COMENTARIO_MAX;
      limparErro(campoComentario, erroComentario);
    } catch (erro) {
      // Mensagem da API (ex.: 400 texto invalido, 404 demanda nao existe) embaixo do campo
      mostrarErro(campoComentario, erroComentario, erro.message);
    } finally {
      botaoComentar.disabled = false;
    }
  });

  // Monta um item da lista de comentarios a partir do que a API devolveu:
  // { id, texto, dataHora, usuarioId, usuario, perfil }
  function criarItemComentario(comentario) {
    const classe = classePerfil(comentario.perfil);

    const item = criar('li', 'comentario');
    const avatar = criar('span', 'avatar-comentario ' + classe, iniciais(comentario.usuario));

    const cabecalho = criar('div', 'comentario-cabecalho');
    cabecalho.append(
      criar('span', 'comentario-autor', comentario.usuario),
      criar('span', 'badge-perfil ' + classe, comentario.perfil),
      // Data e hora sao obrigatorias em todo comentario (escopo 2.2.6)
      criar('span', 'comentario-data', formatarDataHora(comentario.dataHora))
    );

    const corpo = criar('div', 'comentario-corpo');
    corpo.append(cabecalho, criar('p', 'comentario-texto', comentario.texto));

    // Editar e Apagar aparecem so nos comentarios de quem esta logado.
    // A API confere de novo e responde 403 se for o comentario de outra pessoa.
    if (comentario.usuarioId === usuario.id) {
      corpo.append(criarAcoesComentario(item, comentario));
    }

    item.append(avatar, corpo);
    return item;
  }

  // Confere o texto de um comentario (novo ou editado). Devolve a mensagem
  // de erro, ou null se estiver tudo certo. A API confere as mesmas regras.
  function validarTextoComentario(texto, mensagemVazio) {
    if (texto.length === 0) {
      return mensagemVazio;
    }
    if (texto.length < COMENTARIO_MIN) {
      return 'O comentário precisa ter pelo menos ' + COMENTARIO_MIN + ' caracteres.';
    }
    if (texto.length > COMENTARIO_MAX) {
      return 'O comentário pode ter no máximo ' + COMENTARIO_MAX + ' caracteres.';
    }
    return null;
  }

  // Botoes "Editar" e "Apagar" embaixo do comentario, mais um espaco
  // para a mensagem de erro (por exemplo, se a API nao responder).
  function criarAcoesComentario(item, comentario) {
    const acoes = criar('div', 'acoes-item-comentario');

    const botaoEditar = criar('button', 'btn-texto', 'Editar');
    botaoEditar.type = 'button';
    const botaoApagar = criar('button', 'btn-texto perigo', 'Apagar');
    botaoApagar.type = 'button';
    const erro = criar('span', 'erro-validacao');
    erro.setAttribute('role', 'alert');

    botaoEditar.addEventListener('click', function () {
      abrirEdicao(item, comentario);
    });
    botaoApagar.addEventListener('click', function () {
      apagarComentario(item, comentario, botaoApagar, erro);
    });

    acoes.append(botaoEditar, botaoApagar, erro);
    return acoes;
  }

  // Troca o texto do comentario por uma caixa de edicao com "Salvar" e "Cancelar"
  function abrirEdicao(item, comentario) {
    const corpo = item.querySelector('.comentario-corpo');
    const paragrafo = corpo.querySelector('.comentario-texto');
    const acoes = corpo.querySelector('.acoes-item-comentario');

    const caixa = criar('div', 'editar-comentario');
    const campo = criar('textarea');
    campo.maxLength = COMENTARIO_MAX;
    campo.value = comentario.texto;
    campo.setAttribute('aria-label', 'Editar comentário');
    const erro = criar('span', 'erro-validacao');
    erro.setAttribute('role', 'alert');

    const botoes = criar('div', 'botoes-edicao');
    const botaoCancelar = criar('button', 'btn-texto', 'Cancelar');
    botaoCancelar.type = 'button';
    const botaoSalvar = criar('button', 'btn-primario btn-pequeno', 'Salvar');
    botaoSalvar.type = 'button';
    botoes.append(botaoCancelar, botaoSalvar);
    caixa.append(campo, erro, botoes);

    // Enquanto edita, o texto e os botoes Editar/Apagar ficam escondidos
    paragrafo.hidden = true;
    acoes.hidden = true;
    corpo.append(caixa);
    campo.focus();

    campo.addEventListener('input', function () {
      limparErro(campo, erro);
    });

    // Cancelar: desiste da edicao e volta o texto como estava
    botaoCancelar.addEventListener('click', function () {
      caixa.remove();
      paragrafo.hidden = false;
      acoes.hidden = false;
    });

    botaoSalvar.addEventListener('click', async function () {
      const texto = campo.value.trim();
      const problema = validarTextoComentario(texto, 'O comentário não pode ficar vazio.');
      if (problema) {
        mostrarErro(campo, erro, problema);
        return;
      }

      // Desativado ate a resposta, para nao enviar duas vezes
      botaoSalvar.disabled = true;
      try {
        const atualizado = await chamarApi('/demandas/' + idDemanda + '/comentarios/' + comentario.id, {
          method: 'PUT',
          body: JSON.stringify({ texto: texto })
        });
        // A API devolve o comentario como ficou no banco: monta o item de novo com ele
        item.replaceWith(criarItemComentario(atualizado));
      } catch (falha) {
        mostrarErro(campo, erro, falha.message);
        botaoSalvar.disabled = false;
      }
    });
  }

  // Apaga o comentario, depois de confirmar com a pessoa
  async function apagarComentario(item, comentario, botao, erro) {
    erro.textContent = '';
    const confirmou = window.confirm('Apagar este comentário? Esta ação não pode ser desfeita.');
    if (!confirmou) {
      return;
    }

    botao.disabled = true;
    try {
      await chamarApi('/demandas/' + idDemanda + '/comentarios/' + comentario.id, { method: 'DELETE' });
      item.remove();
      atualizarContadorComentarios();
    } catch (falha) {
      erro.textContent = falha.message;
      botao.disabled = false;
    }
  }

  function atualizarContadorComentarios() {
    const total = listaComentarios.querySelectorAll('.comentario').length;
    contadorComentarios.textContent = total;
    if (total === 0 && !listaComentarios.querySelector('.lista-vazia')) {
      listaComentarios.append(criar('li', 'lista-vazia', 'Nenhum comentário ainda. Seja o primeiro a comentar.'));
    }
  }

  // ===================================================================
  // 3. ALTERAR STATUS
  // ===================================================================

  campoStatus.addEventListener('change', function () {
    limparErro(campoStatus, erroStatus);
    mensagemAcao.textContent = '';
  });

  
  formStatus.addEventListener('submit', async function (evento) {
    evento.preventDefault();
    // Cada tentativa comeca limpa, sem mensagens da tentativa anterior
    limparErro(campoStatus, erroStatus);
    mensagemAcao.textContent = '';

    const novoStatus = campoStatus.value;

    // Selecao obrigatoria
    if (novoStatus === '') {
      mostrarErro(campoStatus, erroStatus, 'Selecione o novo status.');
      return;
    }

    // Aceita apenas os status previstos no escopo. Protege contra um valor
    // alterado na mao pelo navegador (por exemplo, pelo DevTools).
    if (!(novoStatus in STATUS)) {
      mostrarErro(campoStatus, erroStatus, 'Status inválido. Escolha um dos status previstos no sistema.');
      return;
    }

    // O cancelamento tem fluxo proprio, com confirmacao
    if (novoStatus === 'cancelada') {
      cancelarDemanda();
      return;
    }

    const erro = verificarTransicao(statusAtual, novoStatus);
    if (erro) {
      mostrarErro(campoStatus, erroStatus, erro);
      return;
    }

    // Transicao valida: grava na API (que confere as regras de novo e registra no historico)
    await gravarStatus(novoStatus);
  });

  // Confere se a transicao de "atual" para "novo" e permitida.
  // Devolve a mensagem de erro, ou null se a transicao puder ser feita.
  function verificarTransicao(atual, novo) {
    if (novo === atual) {
      return 'A demanda já está com o status ' + STATUS[atual] + '.';
    }

    if (TRANSICOES_VALIDAS[atual].length === 0) {
      return 'Uma demanda ' + STATUS[atual] + ' não pode mais mudar de status.';
    }

    // Mensagens especificas para as duas regras citadas no escopo 2.2.4
    if (atual === 'andamento' && novo === 'concluida') {
      return 'Uma demanda Em andamento não pode ser concluída diretamente. ' +
             'Ela precisa passar por Em revisão antes.';
    }
    if (atual === 'andamento' && novo === 'aberta') {
      return 'Uma demanda Em andamento não pode voltar para Aberta.';
    }

    if (!TRANSICOES_VALIDAS[atual].includes(novo)) {
      return 'Não é permitido mudar o status de ' + STATUS[atual] + ' para ' + STATUS[novo] + '.';
    }

    // Transicao valida no ciclo de vida: falta conferir o perfil (escopo 2.1)
    if (!podeGerenciar()) {
      if (demanda.responsavelId !== usuario.id) {
        return 'O perfil Membro da Equipe só pode mudar o status das demandas em que é o responsável.';
      }
      const permitidas = TRANSICOES_MEMBRO[atual] || [];
      if (!permitidas.includes(novo)) {
        return 'O perfil Membro da Equipe não pode mudar o status de ' +
               STATUS[atual] + ' para ' + STATUS[novo] + '.';
      }
    }

    return null;
  }

  // Mostra o status em todos os lugares da tela e ajusta os controles
  function aplicarStatus(novoStatus) {
    statusAtual = novoStatus;

    // Barra de 4px do card principal: troca a classe status-...
    document.getElementById('card-demanda').className = 'card card-demanda status-' + novoStatus;

    // Os dois badges de status (cabecalho e card de informacoes)
    preencherBadge('badge-status', 'status-badge ' + novoStatus, STATUS[novoStatus]);
    preencherBadge('info-status', 'status-badge ' + novoStatus, STATUS[novoStatus]);

    // Status finais: nao ha mais transicoes, entao os controles sao desativados
    const statusFinal = TRANSICOES_VALIDAS[novoStatus].length === 0;
    campoStatus.disabled = statusFinal;
    formStatus.querySelector('button').disabled = statusFinal;
    botaoCancelar.disabled = statusFinal;
  }

  // ===================================================================
  // 4. CANCELAR DEMANDA
  // ===================================================================

  botaoCancelar.addEventListener('click', function () {
    limparErro(campoStatus, erroStatus);
    mensagemAcao.textContent = '';
    cancelarDemanda();
  });

  async function cancelarDemanda() {
    // Uma demanda concluida nao pode ser cancelada (escopo 2.2.4)
    if (statusAtual === 'concluida') {
      mostrarErro(campoStatus, erroStatus, 'Uma demanda Concluída não pode ser cancelada.');
      return;
    }
    if (statusAtual === 'cancelada') {
      mostrarErro(campoStatus, erroStatus, 'Esta demanda já está cancelada.');
      return;
    }

    // Somente Lider de Projeto e Administrador podem cancelar (escopo 2.1)
    if (!podeGerenciar()) {
      mostrarErro(campoStatus, erroStatus, 'O perfil Membro da Equipe não pode cancelar demandas.');
      return;
    }

    // Confirmacao antes de uma acao sem volta no fluxo da demanda
    const confirmou = window.confirm(
      'Tem certeza que deseja cancelar esta demanda?\n\n' +
      'Ela não será excluída: o status passa para Cancelada e o histórico ' +
      'continua guardado. Depois disso, o status não poderá mais ser alterado.'
    );
    if (!confirmou) {
      return;
    }

    // [Beatriz] Cancelar e mudar o status para Cancelada: a demanda nao e excluida (escopo 2.2.8)  
    await gravarStatus('cancelada');
  }

  // [Beatriz] Envia o novo status para a API (PATCH /demandas/:id/status).
  // Se der certo, recarrega a demanda (status, data da ultima atualizacao) e o historico.
  // Se der erro (400, 403...), a mensagem da API aparece embaixo do seletor.
  async function gravarStatus(chave) {
    const botaoAplicar = formStatus.querySelector('button');
    botaoAplicar.disabled = true;
    botaoCancelar.disabled = true;
    try {
      const resposta = await chamarApi('/demandas/' + idDemanda + '/status', {
        method: 'PATCH',
        body: JSON.stringify({ status: STATUS[chave] })
      });

      demanda = await chamarApi('/demandas/' + idDemanda);
      preencherDemanda(demanda); // tambem reativa ou desativa os controles conforme o novo status
      formStatus.reset();
      mostrarSucesso(resposta.message + '.');
      carregarHistorico();
    } catch (erro) {
      mostrarErro(campoStatus, erroStatus, erro.message);
      // volta os controles como estavam (status finais continuam desativados)
      aplicarStatus(statusAtual);
    }
  }

  // ===================================================================
  // 5. HISTORICO DE ALTERACOES - funcoes desta secao: Beatriz Borelli Valadares (Aluna 3)
  // ===================================================================

  async function carregarHistorico() {
    try {
      const historico = await chamarApi('/demandas/' + idDemanda + '/historico');
      listaHistorico.textContent = '';
      if (historico.length === 0) {
        listaHistorico.append(criar('li', 'lista-vazia', 'Nenhuma alteração registrada ainda.'));
        return;
      }
      historico.forEach(function (registro) {
        listaHistorico.append(criarItemHistorico(registro));
      });
    } catch (erro) {
      listaHistorico.textContent = '';
      listaHistorico.append(criar('li', 'lista-vazia erro', erro.message));
    }
  }

  // Monta um item do historico a partir do que a API devolveu:
  // { id, tipo, valorAnterior, valorNovo, dataHora, usuarioId, usuario }
  // A frase segue o formato do escopo (2.2.7), por exemplo:
  // "Julia Santos alterou o status da demanda de Aberta para Em andamento."
  // Tudo entra com textContent: um texto vindo do banco nunca vira HTML.
  function criarItemHistorico(registro) {
    const item = criar('li', 'timeline-item');
    item.append(criar('span', 'timeline-ponto ' + corDoHistorico(registro)));

    const frase = criar('p', 'timeline-texto');
    frase.append(criar('strong', '', registro.usuario));

    const anterior = registro.valorAnterior;
    const novo = registro.valorNovo;
    switch (registro.tipo) {
      case 'STATUS':
        frase.append(' alterou o status da demanda de ', criar('em', '', anterior),
                     ' para ', criar('em', '', novo), '.');
        break;
      case 'PRIORIDADE':
        frase.append(' alterou a prioridade de ', criar('em', '', anterior),
                     ' para ', criar('em', '', novo), '.');
        break;
      case 'RESPONSAVEL':
        frase.append(' alterou o responsável de ', criar('em', '', anterior || '(ninguém)'),
                     ' para ', criar('em', '', novo || '(ninguém)'), '.');
        break;
      case 'PRAZO':
        frase.append(' alterou o prazo de ', criar('em', '', anterior || '(sem prazo)'),
                     ' para ', criar('em', '', novo || '(sem prazo)'), '.');
        break;
      case 'CANCELAMENTO':
        frase.append(' cancelou a demanda.');
        break;
      case 'CRIACAO':
        frase.append(' criou a demanda.');
        break;
      default:
        frase.append(' editou a demanda.');
    }

    item.append(frase, criar('span', 'timeline-data', formatarDataHora(registro.dataHora)));
    return item;
  }

  // Cor da bolinha de cada item (classes cor-... do CSS desta tela)
  function corDoHistorico(registro) {
    switch (registro.tipo) {
      case 'STATUS':       return 'cor-' + (chaveDoStatus(registro.valorNovo) || 'aberta');
      case 'CANCELAMENTO': return 'cor-cancelada';
      case 'PRIORIDADE':   return 'cor-prioridade';
      case 'RESPONSAVEL':  return 'cor-responsavel';
      case 'PRAZO':        return 'cor-prazo';
      default:             return 'cor-aberta';
    }
  }

  // ===================================================================
  // FUNCOES DE APOIO
  // ===================================================================

  // Chama a API e devolve o JSON da resposta.
  // Se a API responder com erro (400, 401, 403, 404, 500) ou estiver desligada,
  // lanca um Error com a mensagem para mostrar na tela.
  async function chamarApi(caminho, opcoes) {
    let resposta;
    try {
      resposta = await fetch(API_URL + caminho, Object.assign({ headers: criarCabecalhos() }, opcoes));
    } catch (erro) {
      // fetch so cai aqui quando nem chegou no servidor (API desligada, endereco errado...)
      console.error(erro);
      throw new Error('Não foi possível conectar com a API. Confira se o servidor está rodando (npm start).');
    }

    let dados = null;
    try {
      dados = await resposta.json();
    } catch {
      // a resposta nao veio em JSON; tratada abaixo como resposta inesperada
    }

    if (!resposta.ok) {
      const mensagem = dados && dados.message ? dados.message : 'a API respondeu de um jeito inesperado.';
      throw new Error('Erro ' + resposta.status + ': ' + mensagem);
    }
    if (dados === null) {
      throw new Error('A API respondeu de um jeito inesperado.');
    }
    return dados;
  }

  // Administrador e Lider de Projeto gerenciam as demandas (escopo 2.1)
  function podeGerenciar() {
    return usuario.perfil === 'Administrador' || usuario.perfil === 'Líder de Projeto';
  }

  // Badge de perfil e iniciais de quem esta logado, no topo da pagina
  function mostrarUsuarioNoTopo(u) {
    const badge = document.getElementById('badge-perfil-topo');
    badge.className = 'badge-perfil ' + classePerfil(u.perfil);
    badge.textContent = u.perfil;

    const avatar = document.getElementById('avatar-topo');
    avatar.textContent = iniciais(u.nome);
    avatar.title = u.nome;
  }

  // Esconde o conteudo e mostra uma mensagem no lugar (erro ao carregar a demanda)
  function mostrarAvisoPagina(mensagem) {
    conteudoDemanda.hidden = true;
    avisoPagina.textContent = mensagem;
    avisoPagina.classList.add('erro');
    avisoPagina.hidden = false;
  }

  // Mensagem verde de confirmacao depois de uma acao gravada com sucesso
  function mostrarSucesso(mensagem) {
    mensagemAcao.classList.remove('pendente');
    mensagemAcao.textContent = mensagem;
  }

  // Mostra a mensagem de erro e marca o campo com borda vermelha
  function mostrarErro(campo, areaErro, mensagem) {
    areaErro.textContent = mensagem;
    campo.classList.add('campo-invalido');
    campo.focus();
  }

  function limparErro(campo, areaErro) {
    areaErro.textContent = '';
    campo.classList.remove('campo-invalido');
    mensagemAcao.classList.remove('pendente');
  }

  // Cria um elemento com classe e texto (textContent: o texto nunca vira HTML)
  function criar(tag, classe, conteudo) {
    const elemento = document.createElement(tag);
    if (classe) {
      elemento.className = classe;
    }
    if (conteudo !== undefined) {
      elemento.textContent = conteudo;
    }
    return elemento;
  }

  // Coloca um texto no elemento com esse id
  function texto(id, valor) {
    document.getElementById(id).textContent = valor;
  }

  // Badge com bolinha colorida: troca a classe e o texto (o ultimo <span> de dentro)
  function preencherBadge(id, classe, valor) {
    const badge = document.getElementById(id);
    badge.className = classe;
    badge.lastElementChild.textContent = valor;
  }

  // "Em andamento" -> "andamento" (chave usada no STATUS e nas classes do CSS)
  function chaveDoStatus(nome) {
    return Object.keys(STATUS).find(function (chave) {
      return STATUS[chave] === nome;
    });
  }

  function classePerfil(perfil) {
    return CLASSE_PERFIL[perfil] || '';
  }

  // "Ana Paula Silva" -> "AS" (primeira letra do primeiro e do ultimo nome)
  function iniciais(nome) {
    const partes = String(nome || '').trim().split(/\s+/);
    const primeira = partes[0] ? partes[0][0] : '';
    const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
    return (primeira + ultima).toUpperCase();
  }

  // "2026-08-26" -> "26/08/2026" (a API manda as datas como texto, sem fuso)
  function formatarData(textoData) {
    const [ano, mes, dia] = textoData.slice(0, 10).split('-');
    return dia + '/' + mes + '/' + ano;
  }

  // "2026-08-12T14:22:05" -> "12/08/2026 14:22"
  function formatarDataHora(textoData) {
    if (!textoData) {
      return '-';
    }
    return formatarData(textoData) + ' ' + textoData.slice(11, 16);
  }
});
