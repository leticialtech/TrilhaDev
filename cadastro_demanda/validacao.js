/*
  Autor: Luísa Moraes Miguel
  RA: 26000274
  Arquivo: validacao.js
  Descrição: Validações em JavaScript da tela de Cadastro/Edição de Demanda (Reunião 3).
  Usado tanto por cadastro-demanda.html quanto por edicao-demanda.html, já que os
  dois formulários têm os mesmos campos (só a edição tem um campo "status" a mais).
  Sem envio real para backend ainda — só a validação no lado do cliente pedida nesta etapa.

  Campos que NÃO recebem validação aqui porque não existem nesta tela: e-mail e senha
  (fazem parte da tela de Login/Cadastro de usuário, não desta).
*/

// Espera todo o HTML da página carregar antes de procurar os elementos do formulário.
// Sem isso, o script poderia rodar antes do <form> existir na página e travar.
document.addEventListener('DOMContentLoaded', function () {

  // Pega o formulário da página pela classe usada tanto no cadastro quanto na edição.
  const formulario = document.querySelector('.formulario');
  // Se por algum motivo a página não tiver formulário, o script simplesmente para aqui.
  if (!formulario) {
    return;
  }

  // Listas com os únicos valores que o sistema aceita para tipo e prioridade,
  // conforme os itens 2.2.1 e 2.2.2 do documento de escopo do sistema.
  const TIPOS_VALIDOS = ['tarefa', 'defeito', 'melhoria', 'documentacao'];
  const PRIORIDADES_VALIDAS = ['critica', 'alta', 'media', 'baixa'];
  // Lista com os únicos status aceitos, conforme o item 2.2.3 do escopo.
  const STATUS_VALIDOS = ['Aberta', 'Em andamento', 'Em revisão', 'Concluída', 'Cancelada'];

  // Tamanhos mínimo/máximo aceitos para título e descrição da demanda.
  // O máximo já existe como atributo maxlength no HTML; aqui repetimos o valor
  // só para poder escrever a mensagem de erro certa quando ultrapassar o limite.
  const TITULO_MIN = 5;
  const TITULO_MAX = 120;
  const DESCRICAO_MIN = 20;
  const DESCRICAO_MAX = 1000;

  // Desliga a validação automática do navegador (os balõezinhos padrão),
  // porque vamos mostrar nossas próprias mensagens de erro em português.
  formulario.setAttribute('novalidate', 'true');

  // Registra a função que roda toda vez que alguém tenta enviar o formulário.
  formulario.addEventListener('submit', function (evento) {

    // Impede o navegador de enviar/recarregar a página imediatamente.
    // Só deixamos isso acontecer de verdade se tudo estiver válido (lá no final).
    evento.preventDefault();

    // Apaga as mensagens de erro de uma tentativa de envio anterior, se houver,
    // para não ficar acumulando erros antigos a cada novo clique em "Salvar"/"Criar".
    limparErros();

    // Variável que guarda se o formulário inteiro está válido até agora.
    // Começa como "true" e vira "false" assim que a primeira regra for quebrada.
    let valido = true;

    // ---------- TÍTULO ----------
    const campoTitulo = document.getElementById('titulo');
    const valorTitulo = campoTitulo.value.trim();
    // "trim()" remove espaços em branco do início/fim, pra alguém não conseguir
    // enviar um título só com espaços e passar despercebido como preenchido.

    if (valorTitulo.length === 0) {
      mostrarErro(campoTitulo, 'O título é obrigatório.');
      valido = false;
    } else if (valorTitulo.length < TITULO_MIN) {
      mostrarErro(campoTitulo, 'O título precisa ter pelo menos ' + TITULO_MIN + ' caracteres.');
      valido = false;
    } else if (valorTitulo.length > TITULO_MAX) {
      mostrarErro(campoTitulo, 'O título pode ter no máximo ' + TITULO_MAX + ' caracteres.');
      valido = false;
    }
    // Bloco acima garante que o título não fique vazio e respeite o tamanho
    // mínimo/máximo definido para a demanda.

    // ---------- DESCRIÇÃO ----------
    const campoDescricao = document.getElementById('descricao');
    const valorDescricao = campoDescricao.value.trim();

    if (valorDescricao.length === 0) {
      mostrarErro(campoDescricao, 'A descrição é obrigatória.');
      valido = false;
    } else if (valorDescricao.length < DESCRICAO_MIN) {
      mostrarErro(campoDescricao, 'A descrição precisa ter pelo menos ' + DESCRICAO_MIN + ' caracteres.');
      valido = false;
    } else if (valorDescricao.length > DESCRICAO_MAX) {
      mostrarErro(campoDescricao, 'A descrição pode ter no máximo ' + DESCRICAO_MAX + ' caracteres.');
      valido = false;
    }
    // Mesma lógica do título, aplicada à descrição da demanda.

    // ---------- PROJETO ASSOCIADO ----------
    const campoProjeto = document.getElementById('projeto');

    if (campoProjeto.value.trim().length === 0) {
      mostrarErro(campoProjeto, 'Selecione um projeto.');
      valido = false;
    }
    // Garante que a opção em branco ("Selecione um projeto") não seja aceita
    // como uma escolha válida no cadastro.

    // ---------- TIPO DA DEMANDA ----------
    const tipoMarcado = formulario.querySelector('input[name="tipo"]:checked');
    const grupoTipo = document.querySelector('input[name="tipo"]').closest('.campo');

    if (!tipoMarcado || !TIPOS_VALIDOS.includes(tipoMarcado.value)) {
      mostrarErroGrupo(grupoTipo, 'Selecione um tipo de demanda válido.');
      valido = false;
    }
    // Verifica duas coisas ao mesmo tempo: se algum rádio foi marcado, e se o
    // valor marcado está dentro da lista de tipos aceitos pelo sistema
    // (Tarefa, Defeito, Melhoria ou Documentação).

    // ---------- PRIORIDADE ----------
    const prioridadeMarcada = formulario.querySelector('input[name="prioridade"]:checked');
    const grupoPrioridade = document.querySelector('input[name="prioridade"]').closest('.campo');

    if (!prioridadeMarcada || !PRIORIDADES_VALIDAS.includes(prioridadeMarcada.value)) {
      mostrarErroGrupo(grupoPrioridade, 'Selecione uma prioridade válida.');
      valido = false;
    }
    // Mesma verificação do tipo, mas para a prioridade (Crítica, Alta, Média ou Baixa).

    // ---------- STATUS ----------
    // Este campo só existe na tela de EDIÇÃO. Na tela de CADASTRO o status vem
    // fixo como "Aberta" (não é um <select>), por isso testamos se o elemento existe.
    const campoStatus = document.getElementById('status');

    if (campoStatus && !STATUS_VALIDOS.includes(campoStatus.value)) {
      mostrarErro(campoStatus, 'Selecione um status válido.');
      valido = false;
    }
    // Garante que, quando existir o seletor de status, o valor escolhido seja
    // um dos cinco status previstos no escopo do sistema.

    // ---------- PRAZO DE FINALIZAÇÃO ----------
    const campoPrazo = document.getElementById('prazo');

    if (campoPrazo.value) {
      const dataPrazo = new Date(campoPrazo.value + 'T00:00:00');
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      // "setHours(0,0,0,0)" zera a hora de "hoje" para comparar só a data,
      // sem o horário atual atrapalhar a comparação.

      if (isNaN(dataPrazo.getTime())) {
        mostrarErro(campoPrazo, 'Informe uma data válida.');
        valido = false;
      } else if (dataPrazo < hoje) {
        mostrarErro(campoPrazo, 'O prazo não pode ser uma data no passado.');
        valido = false;
      }
    }
    // O prazo é opcional (o escopo permite definir depois), então só validamos
    // o formato e a consistência da data quando o campo estiver preenchido.
    // A verificação de feriado por API fica para uma etapa futura, como o
    // próprio roteiro da Reunião 3 avisa.

    // ---------- RESULTADO FINAL ----------
    if (valido) {
      alert('Formulário válido! Redirecionando para a lista de demandas...');
      // Ainda não existe backend, então não há dados de verdade sendo salvos.
      // Este redirecionamento só simula o que aconteceria depois de criar/editar
      // a demanda com sucesso: voltar para a tela de Listagem.
      window.location.href = 'listagem_demandas.html';
    }
    // Se "valido" continuar "true" depois de todas as checagens acima, o
    // formulário pode seguir; caso contrário, o envio já foi bloqueado lá no
    // "evento.preventDefault()" no começo da função.
  });

  // ---------- FUNÇÕES AUXILIARES ----------

  // Mostra uma mensagem de erro logo abaixo de um campo (input/select/textarea)
  // e deixa a borda dele vermelha, pra chamar atenção visualmente.
  function mostrarErro(campo, mensagem) {
    campo.classList.add('campo-invalido');
    const erro = document.createElement('span');
    erro.className = 'erro-validacao';
    erro.textContent = mensagem;
    campo.insertAdjacentElement('afterend', erro);
  }
  // "insertAdjacentElement('afterend', erro)" coloca a mensagem de erro logo
  // depois do campo na estrutura do HTML, sem precisar reescrever a página toda.

  // Mesma ideia da função acima, mas usada para os grupos de rádio (tipo e
  // prioridade), onde o erro precisa aparecer depois do grupo inteiro de opções,
  // e não depois de um único input.
  function mostrarErroGrupo(grupoCampo, mensagem) {
    const erro = document.createElement('span');
    erro.className = 'erro-validacao';
    erro.textContent = mensagem;
    grupoCampo.appendChild(erro);
  }

  // Remove todas as mensagens de erro e as bordas vermelhas deixadas por uma
  // tentativa de envio anterior, preparando o formulário para uma nova checagem.
  function limparErros() {
    document.querySelectorAll('.erro-validacao').forEach(function (elemento) {
      elemento.remove();
    });
    document.querySelectorAll('.campo-invalido').forEach(function (elemento) {
      elemento.classList.remove('campo-invalido');
    });
  }
  // Essas duas buscas (querySelectorAll) pegam, respectivamente, todas as
  // mensagens de erro e todos os campos marcados como inválidos na tela.

});