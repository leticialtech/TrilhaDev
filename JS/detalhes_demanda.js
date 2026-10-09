/*
  Autor: Nicolas Marques Linares - Aluno 5
  RA: 24015266
  Arquivo: detalhes_demanda.js
  Tela: Detalhes da Demanda (HTML/detalhes_demanda.html)
  Projeto Integrador II - Reuniao 3: validacoes em JavaScript

  O que este arquivo faz:
    1. Novo comentario (escopo 2.2.6): impede envio vazio ou so com espacos,
       confere o tamanho minimo e maximo e, se estiver tudo certo, adiciona o
       comentario na lista com o nome do usuario e a data/hora do registro.
    2. Alterar status (escopo 2.2.3 e 2.2.4): aceita apenas os cinco status
       previstos e somente as transicoes validas do ciclo de vida da demanda.
    3. Perfil do usuario (escopo 2.1): o Funcionario so pode fazer as
       transicoes Aberta -> Em andamento e Em andamento -> Em revisao.
    4. Cancelar demanda (escopo 2.2.8): pede confirmacao antes, porque a
       demanda nao e excluida, apenas passa para o status Cancelada.
    Toda mudanca de status gera uma entrada no historico (escopo 2.2.7).

  Ainda nao existe integracao com o backend: os dados ficam so na pagina
  e voltam ao estado inicial quando ela e recarregada.
*/

document.addEventListener('DOMContentLoaded', function () {

  // ===================================================================
  // DADOS DA TELA (mock)
  // ===================================================================

  // Usuario logado neste mock. Para testar as regras do perfil Funcionario,
  // basta trocar o perfil para 'funcionario' e recarregar a pagina.
  const USUARIO_LOGADO = {
    nome: 'João Pedro',
    iniciais: 'JP',
    perfil: 'gerente'          // 'administrador', 'gerente' ou 'funcionario'
  };

  // Nome exibido de cada perfil (o mesmo usado nos badges da identidade visual)
  const NOMES_PERFIL = {
    administrador: 'Administrador',
    gerente: 'Gerente',
    funcionario: 'Funcionário'
  };

  // Os unicos cinco status aceitos pelo sistema (escopo 2.2.3).
  // A chave e o valor usado no <select>; o nome e o texto mostrado na tela.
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

  // Transicoes que o Funcionario pode fazer (escopo 2.1.3 e 2.2.4).
  // As demais ficam restritas ao Gerente e ao Administrador.
  const TRANSICOES_FUNCIONARIO = {
    aberta:    ['andamento'],
    andamento: ['revisao']
  };

  // Limites do comentario. O maximo tambem esta no atributo maxlength do HTML;
  // repetimos aqui para mostrar a mensagem certa e para nao depender so do HTML.
  const COMENTARIO_MIN = 5;
  const COMENTARIO_MAX = 500;

  // Status com que a demanda chega na tela (o mesmo que esta no HTML)
  let statusAtual = 'andamento';

  // ===================================================================
  // ELEMENTOS DA PAGINA
  // ===================================================================

  const formComentario      = document.getElementById('form-comentario');
  const campoComentario     = document.getElementById('comentario');
  const erroComentario      = document.getElementById('erro-comentario');
  const contadorCaracteres  = document.getElementById('contador-caracteres');
  const listaComentarios    = document.getElementById('lista-comentarios');
  const contadorComentarios = document.getElementById('contador-comentarios');

  const formStatus      = document.getElementById('form-status');
  const campoStatus     = document.getElementById('novo-status');
  const erroStatus      = document.getElementById('erro-status');
  const notaTransicoes  = document.getElementById('nota-transicoes');
  const mensagemAcao    = document.getElementById('mensagem-acao');
  const botaoCancelar   = document.getElementById('btn-cancelar');

  const cardDemanda     = document.getElementById('card-demanda');
  const badgeStatus     = document.getElementById('badge-status');
  const infoStatus      = document.getElementById('info-status');
  const infoAtualizacao = document.getElementById('info-atualizacao');
  const listaHistorico  = document.getElementById('lista-historico');

  // Mostra, ja ao abrir a pagina, quais status podem vir a seguir
  atualizarNotaTransicoes();

  // ===================================================================
  // 1. NOVO COMENTARIO
  // ===================================================================

  // Contador de caracteres atualizado enquanto o usuario digita.
  // Tambem apaga a mensagem de erro assim que ele volta a escrever.
  campoComentario.addEventListener('input', function () {
    contadorCaracteres.textContent = campoComentario.value.length + '/' + COMENTARIO_MAX;
    limparErro(campoComentario, erroComentario);
  });

  formComentario.addEventListener('submit', function (evento) {
    // Impede o envio padrao do formulario: quem decide se pode enviar e a validacao
    evento.preventDefault();

    // trim() remove os espacos do inicio e do fim. Assim, um comentario
    // digitado so com espacos ou quebras de linha conta como vazio.
    const texto = campoComentario.value.trim();

    if (texto.length === 0) {
      mostrarErro(campoComentario, erroComentario, 'Escreva o comentário antes de publicar.');
      return;
    }
    if (texto.length < COMENTARIO_MIN) {
      mostrarErro(campoComentario, erroComentario,
        'O comentário precisa ter pelo menos ' + COMENTARIO_MIN + ' caracteres.');
      return;
    }
    if (texto.length > COMENTARIO_MAX) {
      mostrarErro(campoComentario, erroComentario,
        'O comentário pode ter no máximo ' + COMENTARIO_MAX + ' caracteres.');
      return;
    }

    // Chegou aqui: comentario valido
    adicionarComentario(texto);

    // Limpa o formulario para um proximo comentario.
    // (o erro e apagado aqui porque o reset() nao dispara o evento 'input')
    formComentario.reset();
    contadorCaracteres.textContent = '0/' + COMENTARIO_MAX;
    limparErro(campoComentario, erroComentario);
  });

  // Monta o novo comentario com a mesma estrutura dos comentarios do HTML.
  // O texto e colocado com textContent (e nao innerHTML) para que qualquer
  // codigo digitado pelo usuario apareca como texto e nunca seja executado.
  function adicionarComentario(texto) {
    const item = document.createElement('li');
    item.className = 'comentario';

    const avatar = document.createElement('span');
    avatar.className = 'avatar-comentario ' + USUARIO_LOGADO.perfil;
    avatar.textContent = USUARIO_LOGADO.iniciais;

    const corpo = document.createElement('div');
    corpo.className = 'comentario-corpo';

    const cabecalho = document.createElement('div');
    cabecalho.className = 'comentario-cabecalho';

    const autor = document.createElement('span');
    autor.className = 'comentario-autor';
    autor.textContent = USUARIO_LOGADO.nome;

    const badge = document.createElement('span');
    badge.className = 'badge-perfil ' + USUARIO_LOGADO.perfil;
    badge.textContent = NOMES_PERFIL[USUARIO_LOGADO.perfil];

    // Data e hora sao obrigatorias em todo comentario (escopo 2.2.6)
    const data = document.createElement('span');
    data.className = 'comentario-data';
    data.textContent = dataHoraAtual();

    const paragrafo = document.createElement('p');
    paragrafo.className = 'comentario-texto';
    paragrafo.textContent = texto;

    cabecalho.append(autor, badge, data);
    corpo.append(cabecalho, paragrafo);
    item.append(avatar, corpo);

    // A lista mostra o mais recente primeiro, entao o novo entra no topo
    listaComentarios.prepend(item);
    contadorComentarios.textContent = listaComentarios.children.length;
  }

  // ===================================================================
  // 2. ALTERAR STATUS
  // ===================================================================

  campoStatus.addEventListener('change', function () {
    limparErro(campoStatus, erroStatus);
    mensagemAcao.textContent = '';
  });

  formStatus.addEventListener('submit', function (evento) {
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

    const statusAnterior = statusAtual;
    aplicarStatus(novoStatus);
    registrarHistorico(
      'alterou o status da demanda de',
      STATUS[statusAnterior], STATUS[novoStatus], novoStatus
    );
    mensagemAcao.textContent = 'Status alterado para ' + STATUS[novoStatus] + '.';
    formStatus.reset();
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
    if (USUARIO_LOGADO.perfil === 'funcionario') {
      const permitidas = TRANSICOES_FUNCIONARIO[atual] || [];
      if (!permitidas.includes(novo)) {
        return 'O perfil Funcionário não pode mudar o status de ' +
               STATUS[atual] + ' para ' + STATUS[novo] + '.';
      }
    }

    return null;
  }

  // Atualiza tudo o que mostra o status na tela
  function aplicarStatus(novoStatus) {
    statusAtual = novoStatus;

    // Barra de 4px do card principal: troca a classe status-...
    cardDemanda.className = 'card card-demanda status-' + novoStatus;

    // Os dois badges de status (cabecalho e card de informacoes)
    [badgeStatus, infoStatus].forEach(function (badge) {
      badge.className = 'status-badge ' + novoStatus;
      badge.lastChild.textContent = STATUS[novoStatus];
    });

    // A data da ultima atualizacao muda sempre que algo relevante e alterado (escopo 2.2.5)
    infoAtualizacao.textContent = dataHoraAtual();

    atualizarNotaTransicoes();

    // Status finais: nao ha mais transicoes, entao os controles sao desativados
    const statusFinal = TRANSICOES_VALIDAS[novoStatus].length === 0;
    campoStatus.disabled = statusFinal;
    formStatus.querySelector('button').disabled = statusFinal;
    botaoCancelar.disabled = statusFinal;
  }

  // Escreve, abaixo do seletor, o status atual e para quais ele pode ir
  function atualizarNotaTransicoes() {
    const proximos = TRANSICOES_VALIDAS[statusAtual].map(function (chave) {
      return STATUS[chave];
    });

    notaTransicoes.textContent = '';
    notaTransicoes.append('Status atual: ');
    const forte = document.createElement('strong');
    forte.textContent = STATUS[statusAtual];
    notaTransicoes.append(forte, '. ');

    if (proximos.length > 0) {
      notaTransicoes.append('Pode ir para: ' + proximos.join(', ') + '.');
    } else {
      notaTransicoes.append('Este é um status final.');
    }
  }

  // ===================================================================
  // 3. CANCELAR DEMANDA
  // ===================================================================

  botaoCancelar.addEventListener('click', function () {
    limparErro(campoStatus, erroStatus);
    mensagemAcao.textContent = '';
    cancelarDemanda();
  });

  function cancelarDemanda() {
    // Uma demanda concluida nao pode ser cancelada (escopo 2.2.4)
    if (statusAtual === 'concluida') {
      mostrarErro(campoStatus, erroStatus, 'Uma demanda Concluída não pode ser cancelada.');
      return;
    }
    if (statusAtual === 'cancelada') {
      mostrarErro(campoStatus, erroStatus, 'Esta demanda já está cancelada.');
      return;
    }

    // Somente Gerente e Administrador podem cancelar (escopo 2.1)
    if (USUARIO_LOGADO.perfil === 'funcionario') {
      mostrarErro(campoStatus, erroStatus, 'O perfil Funcionário não pode cancelar demandas.');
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

    aplicarStatus('cancelada');
    registrarHistorico('cancelou a demanda.', null, null, 'cancelada');
    mensagemAcao.textContent = 'Demanda cancelada.';
    formStatus.reset();
  }

  // ===================================================================
  // HISTORICO DE ALTERACOES (escopo 2.2.7)
  // ===================================================================

  // Adiciona uma entrada no topo da linha do tempo, no formato do escopo:
  // "Joao alterou o status da demanda de Aberta para Em andamento."
  function registrarHistorico(acao, de, para, statusCor) {
    const item = document.createElement('li');
    item.className = 'timeline-item';

    const ponto = document.createElement('span');
    ponto.className = 'timeline-ponto cor-' + statusCor;

    const texto = document.createElement('p');
    texto.className = 'timeline-texto';

    const nome = document.createElement('strong');
    nome.textContent = USUARIO_LOGADO.nome;
    texto.append(nome, ' ' + acao);

    // Quando ha valor antigo e novo, escreve "de X para Y."
    if (de && para) {
      const antes = document.createElement('em');
      antes.textContent = de;
      const depois = document.createElement('em');
      depois.textContent = para;
      texto.append(' ', antes, ' para ', depois, '.');
    }

    const data = document.createElement('span');
    data.className = 'timeline-data';
    data.textContent = dataHoraAtual();

    item.append(ponto, texto, data);
    listaHistorico.prepend(item);
  }

  // ===================================================================
  // FUNCOES DE APOIO
  // ===================================================================

  // Mostra a mensagem de erro e marca o campo com borda vermelha
  function mostrarErro(campo, areaErro, mensagem) {
    areaErro.textContent = mensagem;
    campo.classList.add('campo-invalido');
    campo.focus();
  }

  function limparErro(campo, areaErro) {
    areaErro.textContent = '';
    campo.classList.remove('campo-invalido');
  }

  // Data e hora atuais no formato usado na tela: dd/mm/aaaa hh:mm
  function dataHoraAtual() {
    const agora = new Date();
    // padStart(2, '0') coloca o zero na frente: 9 vira "09"
    const dia    = String(agora.getDate()).padStart(2, '0');
    const mes    = String(agora.getMonth() + 1).padStart(2, '0'); // janeiro e 0
    const ano    = agora.getFullYear();
    const hora   = String(agora.getHours()).padStart(2, '0');
    const minuto = String(agora.getMinutes()).padStart(2, '0');
    return dia + '/' + mes + '/' + ano + ' ' + hora + ':' + minuto;
  }
});
