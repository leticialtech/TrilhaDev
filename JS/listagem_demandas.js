/*
  Autor: Beatriz Borelli Valadares
  Tela: Listagem de Demandas
  Projeto Integrador II - Reunião 3
  Arquivo: listagem_demandas.js
  Descrição: validação da busca e filtros (tipo e prioridade) da listagem de demandas.
*/

// Espera o HTML carregar inteiro antes de procurar os elementos.
document.addEventListener('DOMContentLoaded', function () {

    // Pega cada elemento da tela pelo id do HTML.
  const campoBusca = document.getElementById('busca');
  const filtroTipo = document.getElementById('filtroTipo');
  const filtroPrioridade = document.getElementById('filtroPrioridade');
  const corpoTabela = document.getElementById('corpoTabela');
  const semResultado = document.getElementById('semResultado');
  const erroBusca = document.getElementById('erroBusca');
    


      // Valores que o sistema aceita, conforme o escopo do PI2.
  const TIPOS_VALIDOS = ['Tarefa', 'Defeito', 'Melhoria', 'Documentação'];
  const PRIORIDADES_VALIDAS = ['Crítica', 'Alta', 'Média', 'Baixa'];
  // Tamanho máximo da busca (o mesmo do maxlength do HTML).
  const BUSCA_MAX = 100;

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

    // Passou em tudo: limpa a mensagem de erro.
    erroBusca.textContent = '';
    return true;
  }

    // Deixa o texto minúsculo e sem acento, para comparar sem erro.
  function normalizar(texto) {
    return texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

    // Mostra ou esconde cada linha da tabela conforme a busca e os filtros.
  function filtrar() {
    const termo = normalizar(campoBusca.value);
    const tipo = normalizar(filtroTipo.value);
    const prioridade = normalizar(filtroPrioridade.value);

    // Pega todas as linhas (tr) dentro do tbody.
    const linhas = corpoTabela.querySelectorAll('tr');

    let visiveis = 0;

    linhas.forEach(function (linha) {
      // cells[0] = título, [1] = tipo, [2] = prioridade, [4] = projeto, [5] = responsável
      const textoBusca = normalizar(
        linha.cells[0].textContent + ' ' +
        linha.cells[1].textContent + ' ' +
        linha.cells[4].textContent + ' ' +
        linha.cells[5].textContent
      );

      const passaBusca = termo === '' || textoBusca.includes(termo);
      const passaTipo = tipo === '' || normalizar(linha.cells[1].textContent) === tipo;
      const passaPrioridade = prioridade === '' || normalizar(linha.cells[2].textContent) === prioridade;

      // A linha só aparece se passar nas três condições ao mesmo tempo.
      if (passaBusca && passaTipo && passaPrioridade) {
        linha.style.display = '';
                visiveis++;
      } else {
        linha.style.display = 'none';
      }
    });
        // Se nenhuma linha ficou visível, mostra a mensagem.
    if (visiveis === 0) {
      semResultado.style.display = 'block';
    } else {
      semResultado.style.display = 'none';
    }
  }

    // Valida primeiro; só filtra se estiver tudo válido.
  function atualizar() {
    if (validar()) {
      filtrar();
    }
  }

  campoBusca.addEventListener('input', atualizar);
  filtroTipo.addEventListener('change', atualizar);
  filtroPrioridade.addEventListener('change', atualizar);


});