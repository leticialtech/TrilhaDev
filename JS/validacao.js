/*
  Autor: Luísa Moraes Miguel
  RA: 26000274
  Arquivo: validacao.js
  Descrição: Validações em JavaScript da tela de Cadastro/Edição de Demanda
  (Reunião 3, ajustado na Reunião 5). Usado por cadastrodemanda.html e
  edicaodemanda.html, que têm os mesmos campos (só a edição tem o campo "status").
  Quando tudo está válido, dispara o evento "formulario-valido", que o
  demanda-api.js escuta para enviar os dados à API.
  Estas validações NÃO substituem as do servidor.
*/

// Espera todo o HTML carregar antes de procurar os elementos do formulário.
// Sem isso, o script poderia rodar antes de o <form> existir e travar.
document.addEventListener('DOMContentLoaded', function () {

  // Pega o formulário pela classe usada tanto no cadastro quanto na edição.
  const formulario = document.querySelector('.formulario');
  // Se a página não tiver formulário, o script simplesmente para aqui.
  if (!formulario) { return; }

  // ---------- CONSTANTES DE REGRAS ----------

  // Listas dos únicos valores aceitos. São iguais às da API (src/tipos.ts),
  // com acento e maiúscula, senão o servidor recusaria os dados.
  const TIPOS_VALIDOS = ['Tarefa', 'Defeito', 'Melhoria', 'Documentação'];
  const PRIORIDADES_VALIDAS = ['Crítica', 'Alta', 'Média', 'Baixa'];
  const STATUS_VALIDOS = ['Aberta', 'Em andamento', 'Em revisão', 'Concluída', 'Cancelada'];

  // Tamanhos mínimo e máximo de título e descrição. O máximo também existe
  // como atributo maxlength no HTML; repetimos aqui só para montar a mensagem de erro.
  const TITULO_MIN = 5;
  const TITULO_MAX = 120;
  const DESCRICAO_MIN = 20;
  const DESCRICAO_MAX = 1000;

  // Desliga os balões padrão do navegador, pois mostramos mensagens próprias em português.
  formulario.setAttribute('novalidate', 'true');

  // ---------- VALIDAÇÃO NO ENVIO ----------

  // Roda toda vez que alguém tenta enviar o formulário.
  formulario.addEventListener('submit', function (evento) {

    // Impede o envio automático do navegador; só seguimos se tudo estiver válido (no final).
    evento.preventDefault();

    // Apaga os erros da tentativa anterior para não acumular mensagens antigas.
    limparErros();

    // Guarda se o formulário está válido; vira false na primeira regra quebrada.
    let valido = true;

    // ----- Bloco TÍTULO: obrigatório e com tamanho mínimo/máximo -----
    const campoTitulo = document.getElementById('titulo');
    // trim() tira espaços do início/fim, para não aceitar título só com espaços.
    const valorTitulo = campoTitulo.value.trim();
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

    // ----- Bloco DESCRIÇÃO: mesma lógica do título -----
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

    // ----- Bloco PROJETO: não aceita a opção em branco -----
    // As opções vêm do banco (GET /projetos); a primeira tem value="" e significa "nada escolhido".
    const campoProjeto = document.getElementById('projeto');
    if (campoProjeto.value.trim().length === 0) {
      mostrarErro(campoProjeto, 'Selecione um projeto.');
      valido = false;
    }

    // ----- Bloco TIPO: algum rádio marcado e com valor aceito pelo sistema -----
    const tipoMarcado = formulario.querySelector('input[name="tipo"]:checked');
    const grupoTipo = document.querySelector('input[name="tipo"]').closest('.campo');
    if (!tipoMarcado || !TIPOS_VALIDOS.includes(tipoMarcado.value)) {
      mostrarErroGrupo(grupoTipo, 'Selecione um tipo de demanda válido.');
      valido = false;
    }

    // ----- Bloco PRIORIDADE: mesma verificação do tipo -----
    const prioridadeMarcada = formulario.querySelector('input[name="prioridade"]:checked');
    const grupoPrioridade = document.querySelector('input[name="prioridade"]').closest('.campo');
    if (!prioridadeMarcada || !PRIORIDADES_VALIDAS.includes(prioridadeMarcada.value)) {
      mostrarErroGrupo(grupoPrioridade, 'Selecione uma prioridade válida.');
      valido = false;
    }

    // ----- Bloco STATUS: só existe na EDIÇÃO -----
    // No cadastro o status é fixo ("Aberta") e não há <select>, por isso testamos se o elemento existe.
    const campoStatus = document.getElementById('status');
    if (campoStatus && !STATUS_VALIDOS.includes(campoStatus.value)) {
      mostrarErro(campoStatus, 'Selecione um status válido.');
      valido = false;
    }

    // ----- Bloco PRAZO: opcional; se preenchido, deve ser data válida e não estar no passado -----
    const campoPrazo = document.getElementById('prazo');
    if (campoPrazo.value) {
      const dataPrazo = new Date(campoPrazo.value + 'T00:00:00');
      const hoje = new Date();
      // Zera a hora de "hoje" para comparar só a data.
      hoje.setHours(0, 0, 0, 0);

      // Na edição o prazo original pode já ter passado; só reclamamos de data no passado
      // se o usuário ALTEROU o prazo (data-original guarda o valor carregado do banco).
      const prazoAlterado = campoPrazo.value !== (campoPrazo.dataset.original || '');

      if (isNaN(dataPrazo.getTime())) {
        mostrarErro(campoPrazo, 'Informe uma data válida.');
        valido = false;
      } else if (dataPrazo < hoje && prazoAlterado) {
        mostrarErro(campoPrazo, 'O prazo não pode ser uma data no passado.');
        valido = false;
      }
    }
    // Feriado nacional NÃO é checado aqui: é validado pelo servidor com uma API externa.

    // ----- Bloco RESULTADO FINAL -----
    // Tudo certo: avisa o demanda-api.js (por um evento), que faz o envio à API.
    // Se algo estiver errado, o envio já foi bloqueado pelo preventDefault() lá em cima.
    if (valido) {
      formulario.dispatchEvent(new Event('formulario-valido'));
    }
  });

  // ---------- FUNÇÕES AUXILIARES ----------

  // Mostra a mensagem de erro logo abaixo de um campo e deixa a borda vermelha.
  function mostrarErro(campo, mensagem) {
    campo.classList.add('campo-invalido');
    const erro = document.createElement('span');
    erro.className = 'erro-validacao';
    erro.textContent = mensagem;
    campo.insertAdjacentElement('afterend', erro);
  }

  // Igual à anterior, mas para grupos de rádio (tipo e prioridade): o erro vai
  // depois do grupo inteiro, e não depois de um único input.
  function mostrarErroGrupo(grupoCampo, mensagem) {
    const erro = document.createElement('span');
    erro.className = 'erro-validacao';
    erro.textContent = mensagem;
    grupoCampo.appendChild(erro);
  }

  // Remove todas as mensagens e bordas vermelhas deixadas por um envio anterior.
  function limparErros() {
    document.querySelectorAll('.erro-validacao').forEach(function (e) { e.remove(); });
    document.querySelectorAll('.campo-invalido').forEach(function (e) { e.classList.remove('campo-invalido'); });
  }
});