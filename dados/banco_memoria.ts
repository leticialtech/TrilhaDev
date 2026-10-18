/*
  Autor: Nicolas Marques Linares - Aluno 5
  RA: 24015266
  Arquivo: dados/banco_memoria.ts
  Projeto Integrador II - Sistema de Acompanhamento de Demandas (demandas.app)
  Reuniao 4: API com Express e TypeScript

  Dados de teste em MEMORIA, compartilhados pela equipe (item 2.1 da Reuniao 4).
  Ainda nao existe o banco MySQL do projeto, entao as rotas leem e gravam
  nestes arrays. Tudo o que for gravado se perde quando o servidor reinicia.

  Os arrays sao exportados para que as rotas de todos usem os MESMOS dados:
    - POST /login e GET /usuarios (Aluno 1) usam "usuarios";
    - GET /dashboard (Aluno 2) e GET /demandas (Aluno 3) leem "demandas";
    - POST /demandas (Aluno 4) da push em "demandas"; GET /projetos le "projetos";
    - GET /demandas/:id e os comentarios (Aluno 5) leem "demandas" e "comentarios".
  Quando o banco de dados for integrado, as rotas continuam iguais e so a forma
  de acesso aos dados muda (este arquivo da lugar as consultas ao MySQL).

  Os valores seguem os nomes do Documento de Visao e da Reuniao 4
  (ex.: "Aberta", "Em andamento", "Crítica", "Líder de Projeto").
*/

// =====================================================================
// TIPOS
// Os "union types" abaixo fazem o TypeScript recusar, ja na compilacao,
// qualquer valor fora do escopo. Ex.: status: "Pendente" vira erro.
// =====================================================================

// Perfis do escopo 2.1 e da Reuniao 4
export type Perfil = "Administrador" | "Líder de Projeto" | "Membro da Equipe";

// Tipos (2.2.1), prioridades (2.2.2) e status (2.2.3) da demanda
export type TipoDemanda = "Tarefa" | "Defeito" | "Melhoria" | "Documentação";
export type Prioridade = "Crítica" | "Alta" | "Média" | "Baixa";
export type StatusDemanda = "Aberta" | "Em andamento" | "Em revisão" | "Concluída" | "Cancelada";

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  senha: string;            // dado de teste; nenhuma rota pode devolver este campo
  perfil: Perfil;
}

export interface Projeto {
  id: number;
  nome: string;
}

// Campos minimos da demanda (escopo 2.2.5)
export interface Demanda {
  id: number;
  codigo: string;
  titulo: string;
  descricao: string;
  tipo: TipoDemanda;
  prioridade: Prioridade;
  status: StatusDemanda;
  projetoId: number;
  responsavelId: number | null;      // null: responsavel em branco
  dataCriacao: string;               // ISO 8601 em UTC, ex.: "2026-08-09T12:12:00.000Z"
  dataAtualizacao: string;
  prazoFinalizacao: string | null;   // AAAA-MM-DD; null: prazo ainda nao definido
}

// Comentario (escopo 2.2.6): ligado a uma demanda e a um usuario, com data e hora
export interface Comentario {
  id: number;
  demandaId: number;
  usuarioId: number;
  texto: string;
  dataHora: string;
}

// Listas com os valores aceitos, para as validacoes das rotas
// (por exemplo, o POST /demandas pode usar TIPOS_DEMANDA.includes(...)).
export const PERFIS: Perfil[] = ["Administrador", "Líder de Projeto", "Membro da Equipe"];
export const TIPOS_DEMANDA: TipoDemanda[] = ["Tarefa", "Defeito", "Melhoria", "Documentação"];
export const PRIORIDADES: Prioridade[] = ["Crítica", "Alta", "Média", "Baixa"];
export const STATUS_DEMANDA: StatusDemanda[] = ["Aberta", "Em andamento", "Em revisão", "Concluída", "Cancelada"];

// =====================================================================
// FUNCAO DE APOIO
// =====================================================================

// Devolve a data de hoje somada a "dias" no formato AAAA-MM-DD
// (dias negativos = datas no passado). E usada nos prazos das demandas 7 a 10
// para que sempre existam demandas "proximas do prazo" e "atrasadas",
// qualquer que seja o dia em que o servidor for iniciado.
function daquiADias(dias: number): string {
  const data = new Date();
  data.setDate(data.getDate() + dias);
  // Monta pela data local (e nao por toISOString, que usa UTC e pode
  // mudar o dia quando o servidor roda perto da meia-noite)
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

// =====================================================================
// DADOS DE TESTE
// =====================================================================

// Usuarios dos tres perfis. Senha em texto puro so porque sao dados de TESTE;
// em producao seria guardada com hash. As senhas seguem a regra da tela de
// cadastro: 8+ caracteres, com maiuscula, minuscula e numero.
export const usuarios: Usuario[] = [
  { id: 1, nome: "João Pedro",     email: "joao.pedro@demandas.app",     senha: "Teste1234", perfil: "Líder de Projeto" },
  { id: 2, nome: "Ana Silva",      email: "ana.silva@demandas.app",      senha: "Teste1234", perfil: "Membro da Equipe" },
  { id: 3, nome: "Letícia Torres", email: "leticia.torres@demandas.app", senha: "Teste1234", perfil: "Administrador" },
  { id: 4, nome: "Julia Santos",   email: "julia.santos@demandas.app",   senha: "Teste1234", perfil: "Membro da Equipe" }
];

// Projetos pre-cadastrados (o escopo 2.1 permite inseri-los direto no banco).
// Os projetos 2 a 4 sao os mesmos que aparecem no select da tela de cadastro.
export const projetos: Projeto[] = [
  { id: 1, nome: "Sistema de Demandas" },
  { id: 2, nome: "Sistema de Vendas Online" },
  { id: 3, nome: "Portal do Aluno" },
  { id: 4, nome: "App de Logística Interna" }
];

// Demandas com tipos, prioridades, status e prazos variados (item 2.1 da Reuniao 4).
// Ha ao menos uma em cada status, tipo e prioridade, com e sem responsavel,
// com e sem prazo, com prazo vencido e com prazo nos proximos dias.
// A demanda 2 e a mesma exibida na tela de detalhes (Reunioes 2 e 3).
export const demandas: Demanda[] = [
  {
    id: 1,
    codigo: "DM-0141",
    titulo: "Corrigir erro no formulário de login",
    descricao: "O login falha quando o e-mail é digitado com letras maiúsculas. " +
               "O sistema deve aceitar o e-mail sem diferenciar maiúsculas e minúsculas.",
    tipo: "Defeito",
    prioridade: "Crítica",
    status: "Aberta",
    projetoId: 1,
    responsavelId: 1,
    dataCriacao: "2026-08-10T13:05:00.000Z",
    dataAtualizacao: "2026-08-10T13:05:00.000Z",
    prazoFinalizacao: "2026-08-27"
  },
  {
    id: 2,
    codigo: "DM-0142",
    titulo: "Criar tela de listagem de demandas",
    descricao: "Desenvolver a tela de listagem de demandas do sistema, apresentando as " +
               "informações principais de cada demanda: título, tipo, prioridade, status, " +
               "projeto, responsável, data de criação e prazo de finalização.",
    tipo: "Tarefa",
    prioridade: "Alta",
    status: "Em andamento",
    projetoId: 1,
    responsavelId: 2,
    dataCriacao: "2026-08-09T12:12:00.000Z",
    dataAtualizacao: "2026-08-12T17:22:00.000Z",
    prazoFinalizacao: "2026-08-26"
  },
  {
    id: 3,
    codigo: "DM-0143",
    titulo: "Ajustar cores do sistema",
    descricao: "Aplicar a paleta do documento de identidade visual em todas as telas.",
    tipo: "Melhoria",
    prioridade: "Baixa",
    status: "Concluída",
    projetoId: 1,
    responsavelId: 3,
    dataCriacao: "2026-07-30T14:00:00.000Z",
    dataAtualizacao: "2026-08-12T19:30:00.000Z",
    prazoFinalizacao: "2026-08-12"
  },
  {
    id: 4,
    codigo: "DM-0144",
    titulo: "Escrever documentação do sistema",
    descricao: "Documentar no README como instalar, configurar e executar o projeto.",
    tipo: "Documentação",
    prioridade: "Média",
    status: "Aberta",
    projetoId: 1,
    responsavelId: null,
    dataCriacao: "2026-08-11T11:40:00.000Z",
    dataAtualizacao: "2026-08-11T11:40:00.000Z",
    prazoFinalizacao: "2026-09-02"
  },
  {
    id: 5,
    codigo: "DM-0145",
    titulo: "Corrigir cálculo do frete para a região Sul",
    descricao: "O frete é somado em duplicidade quando o carrinho tem mais de um item " +
               "do mesmo vendedor e o CEP informado é da região Sul.",
    tipo: "Defeito",
    prioridade: "Alta",
    status: "Em revisão",
    projetoId: 2,
    responsavelId: 2,
    dataCriacao: "2026-08-14T12:00:00.000Z",
    dataAtualizacao: "2026-08-20T18:15:00.000Z",
    prazoFinalizacao: "2026-08-28"
  },
  {
    id: 6,
    codigo: "DM-0146",
    titulo: "Permitir login com redes sociais",
    descricao: "Adicionar login com conta Google no Portal do Aluno.",
    tipo: "Melhoria",
    prioridade: "Baixa",
    status: "Cancelada",
    projetoId: 3,
    responsavelId: 1,
    dataCriacao: "2026-08-05T15:00:00.000Z",
    dataAtualizacao: "2026-08-19T13:45:00.000Z",
    prazoFinalizacao: null
  },
  // As demandas 7 a 10 tem prazo calculado a partir do dia em que o servidor inicia
  {
    id: 7,
    codigo: "DM-0147",
    titulo: "Falha ao gerar boleto no checkout",
    descricao: "O boleto não é gerado quando o CPF do cliente tem zeros à esquerda.",
    tipo: "Defeito",
    prioridade: "Crítica",
    status: "Em andamento",
    projetoId: 2,
    responsavelId: 4,
    dataCriacao: "2026-09-28T14:20:00.000Z",
    dataAtualizacao: "2026-10-02T16:00:00.000Z",
    prazoFinalizacao: daquiADias(2)       // vence em 2 dias
  },
  {
    id: 8,
    codigo: "DM-0148",
    titulo: "Criar relatório de notas por turma",
    descricao: "Gerar um relatório em PDF com as notas de todos os alunos de uma turma.",
    tipo: "Tarefa",
    prioridade: "Média",
    status: "Aberta",
    projetoId: 3,
    responsavelId: 2,
    dataCriacao: "2026-10-01T12:00:00.000Z",
    dataAtualizacao: "2026-10-01T12:00:00.000Z",
    prazoFinalizacao: daquiADias(5)       // vence em 5 dias
  },
  {
    id: 9,
    codigo: "DM-0149",
    titulo: "Melhorar desempenho da busca de pedidos",
    descricao: "A busca de pedidos por código de rastreamento demora mais de 10 segundos.",
    tipo: "Melhoria",
    prioridade: "Alta",
    status: "Aberta",
    projetoId: 4,
    responsavelId: null,
    dataCriacao: "2026-10-05T18:30:00.000Z",
    dataAtualizacao: "2026-10-05T18:30:00.000Z",
    prazoFinalizacao: daquiADias(20)      // prazo ainda distante
  },
  {
    id: 10,
    codigo: "DM-0150",
    titulo: "Documentar API de rastreamento de entregas",
    descricao: "Descrever as rotas, os parâmetros e os exemplos de resposta da API de rastreamento.",
    tipo: "Documentação",
    prioridade: "Baixa",
    status: "Em revisão",
    projetoId: 4,
    responsavelId: 1,
    dataCriacao: "2026-09-20T13:00:00.000Z",
    dataAtualizacao: "2026-10-08T15:10:00.000Z",
    prazoFinalizacao: daquiADias(-3)      // venceu ha 3 dias (atrasada)
  }
];

// Comentarios (escopo 2.2.6).
// A demanda 2 tem os mesmos comentarios que aparecem na tela de detalhes.
// A demanda 4 nao tem comentarios, para demonstrar a lista vazia.
export const comentarios: Comentario[] = [
  {
    id: 1,
    demandaId: 2,
    usuarioId: 3,
    texto: "Seguir a paleta e a tipografia do documento de identidade visual. " +
           "A cor de status só entra como barra de 4px na borda esquerda.",
    dataHora: "2026-08-09T12:20:00.000Z"
  },
  {
    id: 2,
    demandaId: 2,
    usuarioId: 1,
    texto: "Subi a prioridade para alta porque esta tela bloqueia a de detalhes. " +
           "Não esquecer dos dois filtros mínimos exigidos na seção 2.3.",
    dataHora: "2026-08-11T13:08:00.000Z"
  },
  {
    id: 3,
    demandaId: 2,
    usuarioId: 2,
    texto: "Comecei pela estrutura da tabela e pelos badges de status. " +
           "A busca e os filtros ainda estão apenas no visual, sem funcionar.",
    dataHora: "2026-08-12T17:30:00.000Z"
  },
  {
    id: 4,
    demandaId: 1,
    usuarioId: 1,
    texto: "Consegui reproduzir o erro com o e-mail ANA@EMPRESA.COM.",
    dataHora: "2026-08-10T13:30:00.000Z"
  },
  {
    id: 5,
    demandaId: 6,
    usuarioId: 1,
    texto: "Cancelada: o login social ficou fora do escopo deste semestre.",
    dataHora: "2026-08-19T13:45:00.000Z"
  },
  {
    id: 6,
    demandaId: 7,
    usuarioId: 4,
    texto: "O problema está na conversão do CPF para número, que remove os zeros.",
    dataHora: "2026-10-02T16:00:00.000Z"
  }
];
