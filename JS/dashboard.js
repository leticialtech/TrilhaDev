/*
  Script: Dashboard
  Autor: Letícia Leme Medeiros 26001789
  Projeto Integrador II - Sistema de Acompanhamento de Demandas
  Reunião 3: calcula e exibe os indicadores do dashboard (escopo 2.4)
  a partir de uma lista de demandas fixa (mock).
  Quando a API do backend existir, basta trocar a lista "demandas"
  pelo resultado de um fetch.
*/
 
// Valores aceitos pelo escopo, na mesma ordem dos gráficos e legendas
const STATUS = ["Aberta", "Em andamento", "Em revisão", "Concluída", "Cancelada"];
const PRIORIDADES = ["Crítica", "Alta", "Média", "Baixa"];
const TIPOS = ["Tarefa", "Defeito", "Melhoria", "Documentação"];
 
// Cores das fatias das roscas (variáveis do dashboard.css, mesma ordem das legendas)
const CORES_PRIORIDADE = ["var(--vermelho)", "var(--laranja)", "var(--azul)", "var(--verde)"];
const CORES_TIPO = ["var(--roxo)", "var(--vermelho)", "var(--verde)", "var(--laranja)"];
 
// Uma demanda é "próxima do prazo" se vence nos próximos N dias
const DIAS_ALERTA_PRAZO = 7;
 
// Gera uma data de hoje + N dias (negativo = no passado), sem horas
function prazoEm(dias) {
  const data = new Date();
  data.setHours(0, 0, 0, 0);
  data.setDate(data.getDate() + dias);
  return data;
}
 
// Cria uma demanda de exemplo com os campos usados no dashboard
function demanda(titulo, tipo, prioridade, status, dias) {
  return { titulo, tipo, prioridade, status, prazo: prazoEm(dias) };
}
 
// Dados fixos (mock): 28 demandas, os mesmos totais da tela da Reunião 2
const demandas = [
  // Abertas
  demanda("Tela de login", "Tarefa", "Alta", "Aberta", 5),
  demanda("Erro ao salvar demanda", "Defeito", "Crítica", "Aberta", 2),
  demanda("Filtro por prioridade", "Melhoria", "Média", "Aberta", 12),
  demanda("Manual do usuário", "Documentação", "Baixa", "Aberta", 30),
  demanda("Cadastro de projetos", "Tarefa", "Média", "Aberta", 9),
  demanda("Falha no logout", "Defeito", "Crítica", "Aberta", 3),
  demanda("Ordenação da listagem", "Melhoria", "Baixa", "Aberta", 20),
  demanda("Validação de e-mail", "Tarefa", "Alta", "Aberta", 6),
  demanda("README do repositório", "Documentação", "Média", "Aberta", 15),
  // Em andamento
  demanda("API de demandas", "Tarefa", "Alta", "Em andamento", 4),
  demanda("Bug no cálculo do prazo", "Defeito", "Crítica", "Em andamento", 1),
  demanda("Comentários na demanda", "Tarefa", "Média", "Em andamento", 8),
  demanda("Layout responsivo", "Melhoria", "Média", "Em andamento", 10),
  demanda("Diagrama do banco", "Documentação", "Baixa", "Em andamento", 14),
  demanda("Histórico de alterações", "Tarefa", "Alta", "Em andamento", 7),
  demanda("Mensagens de erro claras", "Melhoria", "Baixa", "Em andamento", 18),
  // Em revisão
  demanda("Autenticação", "Tarefa", "Alta", "Em revisão", 2),
  demanda("Erro na tela de detalhes", "Defeito", "Crítica", "Em revisão", 5),
  demanda("Busca textual", "Melhoria", "Média", "Em revisão", 11),
  demanda("Guia de instalação", "Documentação", "Baixa", "Em revisão", 25),
  // Concluídas
  demanda("Estrutura do backend", "Tarefa", "Alta", "Concluída", -3),
  demanda("Tela de listagem", "Tarefa", "Média", "Concluída", -6),
  demanda("Erro de layout no menu", "Defeito", "Baixa", "Concluída", -10),
  demanda("Contraste dos cards", "Defeito", "Média", "Concluída", -12),
  demanda("Resumo do documento de visão", "Documentação", "Média", "Concluída", -15),
  demanda("Servidor Node básico", "Tarefa", "Média", "Concluída", -2),
  // Canceladas
  demanda("Exportar relatório", "Melhoria", "Baixa", "Cancelada", 40),
  demanda("Bug duplicado na listagem", "Defeito", "Alta", "Cancelada", 0)
];
 
// Retorna quantas demandas existem para cada valor de um campo (na ordem de "valores")
function contarPor(lista, campo, valores) {
  return valores.map(valor => lista.filter(d => d[campo] === valor).length);
}
 
// Demanda em aberto = ainda não concluída nem cancelada
function estaEmAberto(d) {
  return d.status !== "Concluída" && d.status !== "Cancelada";
}
 
// Demandas críticas que ainda estão em aberto
function criticasEmAberto(lista) {
  return lista.filter(d => d.prioridade === "Crítica" && estaEmAberto(d));
}
 
// Demandas em aberto com prazo entre hoje e hoje + DIAS_ALERTA_PRAZO
function proximasDoPrazo(lista) {
  const hoje = prazoEm(0);
  const limite = prazoEm(DIAS_ALERTA_PRAZO);
  return lista.filter(d => estaEmAberto(d) && d.prazo >= hoje && d.prazo <= limite);
}
 
// Preenche os três cards de resumo
function atualizarCards(lista) {
  document.getElementById("total-demandas").textContent = lista.length;
  document.getElementById("criticas-abertas").textContent = criticasEmAberto(lista).length;
  document.getElementById("proximas-prazo").textContent = proximasDoPrazo(lista).length;
}
 
// Ajusta altura e número de cada barra do gráfico por status
function atualizarBarras(lista) {
  const contagens = contarPor(lista, "status", STATUS);
  const maior = Math.max(...contagens, 1); // evita divisão por zero
 
  document.querySelectorAll(".coluna-barra").forEach(coluna => {
    const quantidade = contagens[STATUS.indexOf(coluna.dataset.status)];
    // A maior barra ocupa 100% e as demais são proporcionais a ela
    coluna.querySelector(".barra-vertical").style.height = (quantidade / maior) * 100 + "%";
    coluna.querySelector(".valor-barra").textContent = quantidade;
  });
}
 
// Monta o conic-gradient de uma rosca a partir das quantidades de cada fatia
function montarRosca(seletor, contagens, cores) {
  const total = contagens.reduce((soma, qtd) => soma + qtd, 0);
  if (total === 0) return; // sem dados, mantém o visual do CSS
 
  let acumulado = 0;
  const fatias = contagens.map((qtd, i) => {
    const inicio = acumulado;
    acumulado += (qtd / total) * 100;
    return `${cores[i]} ${inicio}% ${acumulado}%`;
  });
 
  document.querySelector(seletor).style.background =
    `conic-gradient(${fatias.join(", ")})`;
}
 
// Atualiza todo o dashboard de uma vez
function atualizarDashboard(lista) {
  atualizarCards(lista);
  atualizarBarras(lista);
  montarRosca(".donut-prioridade", contarPor(lista, "prioridade", PRIORIDADES), CORES_PRIORIDADE);
  montarRosca(".donut-tipo", contarPor(lista, "tipo", TIPOS), CORES_TIPO);
}
 
atualizarDashboard(demandas);