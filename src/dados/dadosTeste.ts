// Dados de teste em memória - PI-II-TIME12
// Reunião 4 - API com Express e TypeScript 
// Autora: Sabrina Prates dos Santos
//
// O que este arquivo faz:
// Guarda os dados que TODAS as rotas usam enquanto não há banco de dados:
// usuários, projetos, demandas e comentários.
//
// Para usar no arquivo de rotas:
// import { usuarios, projetos, demandas, comentarios, proximoId } from "../dadosTeste";

import { Usuario, Projeto, Demanda, Comentario } from "../tipos";

//  Funções auxiliares 
// Os prazos são contados a partir do dia em que o servidor liga.
// Assim sempre existem demandas atrasadas, próximas do prazo e com prazo distante, em qualquer dia de apresentação.

// Data de hoje somando "dias" (negativo = dias atrás). 
function data(dias: number): string {
    const d = new Date();
    d.setDate(d.getDate() + dias);
    return d.toISOString().slice(0, 10); // pega só "AAAA-MM-DD"
}

function dataHora(dias: number): string {
    const d = new Date();
    d.setDate(d.getDate() + dias);
    return d.toISOString();
}

// Próximo id livre de uma lista (maior id + 1). Para usar nos POST.
export function proximoId(lista: { id: number }[]): number {
    let maior = 0;
    for (const item of lista) {
        if (item.id > maior) {
            maior = item.id;
        }
    }
    return maior + 1;
}

//  Usuários (os três perfis) 
export let usuarios: Usuario[] = [
    { id: 1, nome: "Carla Mendes",   email: "carla@pi2.com",    senha: "Admin123",  perfil: "Administrador" },
    { id: 2, nome: "Rafael Souza",   email: "rafael@pi2.com",   senha: "Lider123",  perfil: "Líder de Projeto" },
    { id: 3, nome: "Juliana Costa",  email: "juliana@pi2.com",  senha: "Lider456",  perfil: "Líder de Projeto" },

];

// Projetos 
export let projetos: Projeto[] = [
    { id: 1, nome: "Portal do Aluno",     descricao: "Sistema web para consulta de notas, faltas e matrícula." },
    { id: 2, nome: "App de Agendamentos", descricao: "Aplicativo para agendamento de consultas em clínicas." },
    { id: 3, nome: "Sistema de Estoque",  descricao: "Controle de entrada e saída de produtos de uma loja." }
];

//  Demandas 
// Misturam tipo, prioridade, status, projeto, responsável e prazo (atrasado, próximo, distante e em branco), para
// testar filtros, busca, ordenação e o dashboard.
export let demandas: Demanda[] = [
    {
        id: 1,
        titulo: "Corrigir erro no login do portal",
        descricao: "Alguns alunos não conseguem entrar mesmo com a senha correta.",
        tipo: "Defeito", prioridade: "Crítica", status: "Aberta",
        projetoId: 1, responsavelId: 4,
        dataCriacao: dataHora(-5), dataAtualizacao: dataHora(-5), prazo: data(1)
    },
    {
        id: 2,
        titulo: "Recuperação de senha não envia e-mail",
        descricao: "Ao pedir nova senha, a mensagem de confirmação aparece, mas o e-mail não chega.",
        tipo: "Defeito", prioridade: "Crítica", status: "Em andamento",
        projetoId: 1, responsavelId: 5,
        dataCriacao: dataHora(-3), dataAtualizacao: dataHora(-1), prazo: data(2)
    },
    {
        id: 3,
        titulo: "Agendamento duplicado ao clicar duas vezes em Confirmar",
        descricao: "Dois cliques rápidos no botão Confirmar criam duas consultas iguais.",
        tipo: "Defeito", prioridade: "Crítica", status: "Concluída",
        projetoId: 2, responsavelId: 6,
        dataCriacao: dataHora(-20), dataAtualizacao: dataHora(-9), prazo: data(-8)
    },
    {
        id: 4,
        titulo: "Criar relatório de notas por disciplina",
        descricao: "Relatório com a média da turma em cada disciplina.",
        tipo: "Tarefa", prioridade: "Alta", status: "Aberta",
        projetoId: 1, responsavelId: null,
        dataCriacao: dataHora(-2), dataAtualizacao: dataHora(-2), prazo: data(10)
    },
    {
        id: 5,
        titulo: "Filtro de consultas por especialidade",
        descricao: "Permitir que o paciente filtre os horários disponíveis por especialidade médica.",
        tipo: "Tarefa", prioridade: "Alta", status: "Em andamento",
        projetoId: 2, responsavelId: 6,
        dataCriacao: dataHora(-7), dataAtualizacao: dataHora(-2), prazo: data(4)
    },
    

];

//  Comentários 
export let comentarios: Comentario[] = [
    { id: 1, demandaId: 1,  usuarioId: 2, texto: "Prioridade máxima: vários alunos sem acesso.",   dataHora: dataHora(-5) },
    { id: 2, demandaId: 1,  usuarioId: 4, texto: "Já encontrei a causa, corrijo hoje.",             dataHora: dataHora(-4) },
    { id: 3, demandaId: 2,  usuarioId: 5, texto: "O serviço de e-mail estava mal configurado.",     dataHora: dataHora(-2) },
    { id: 4, demandaId: 5,  usuarioId: 3, texto: "Incluir também o filtro por médico, se der.",     dataHora: dataHora(-6) },
    { id: 5, demandaId: 6,  usuarioId: 5, texto: "Planilha pronta, aguardando revisão.",            dataHora: dataHora(-1) },
    { id: 6, demandaId: 6,  usuarioId: 2, texto: "Vou revisar hoje à tarde.",                       dataHora: dataHora(-1) },
    { id: 7, demandaId: 7,  usuarioId: 1, texto: "Prazo vencido. Favor atualizar o andamento.",    dataHora: dataHora(-1) },
    { id: 8, demandaId: 11, usuarioId: 4, texto: "Faltam as imagens das telas no capítulo 3.",      dataHora: dataHora(-3) }
];