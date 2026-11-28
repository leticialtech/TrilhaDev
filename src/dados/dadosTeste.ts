// Dados de teste em memória - PI-II-TIME12
// Reunião 4 - API com Express e TypeScript 
// Autora: Sabrina Prates dos Santos 26002779
//
// ATENÇÃO: este arquivo não é mais usado pelo sistema. Fica no projeto como registro da Reunião 4.
//
// Para que este arquivo serviu (Reunião 4):
// Ainda não havia banco de dados, e o enunciado pedia um conjunto de dados de teste em
// memória (arrays), compartilhado pela equipe, com projetos, usuários dos três perfis e
// demandas com tipos, prioridades, status e prazos variados. As rotas liam e gravavam
// nestes arrays, o que permitiu construir e testar a API antes de o banco existir.
// Os prazos são calculados a partir do dia em que o servidor liga, para sempre haver
// demandas atrasadas, próximas do prazo e com prazo distante no dashboard.
//
// O que mudou (Reunião 5):
// Os dados passaram a ficar no banco Oracle. A carga inicial do script do banco
// (banco/script_oracle_time12.sql) foi feita a partir destes dados, e as rotas trocaram
// a leitura destes arrays por consultas SQL (getConn), mantendo os mesmos caminhos e as
// mesmas respostas para as telas. Nenhum arquivo importa mais este.
// Os registros abaixo são os dados de teste da época (os usuários são os mesmos do banco);
// os dados atuais estão no banco.

import { Usuario, Projeto, Demanda, Comentario } from "../tipos"; // formato de cada registro

// ---------- Funções auxiliares ----------
// Os prazos são contados a partir do dia em que o servidor liga.
// Assim sempre existem demandas atrasadas, próximas do prazo e com prazo distante, em qualquer dia de apresentação.

// Data de hoje somando "dias" (negativo = dias atrás). Ex.: data(3) = daqui a 3 dias
function data(dias: number): string {
    const d = new Date();                 // pega a data e a hora de agora
    d.setDate(d.getDate() + dias);        // soma os dias (o JavaScript ajusta mês e ano sozinho)
    return d.toISOString().slice(0, 10);  // pega só "AAAA-MM-DD"
}

// Mesma ideia, mas devolvendo data e hora. Ex.: "2026-10-30T14:05:00.000Z"
function dataHora(dias: number): string {
    const d = new Date();                 // pega a data e a hora de agora
    d.setDate(d.getDate() + dias);        // soma (ou subtrai) os dias
    return d.toISOString();               // devolve data e hora completas no formato ISO
}

// Próximo id livre de uma lista (maior id + 1). Era usado nas rotas POST.
export function proximoId(lista: { id: number }[]): number {
    let maior = 0;                        // começa do zero
    for (const item of lista) {           // passa por cada registro da lista
        if (item.id > maior) {            // se o id deste registro for maior que o guardado...
            maior = item.id;              // ...guarda ele como o maior
        }
    }
    return maior + 1;                     // o novo registro recebe o maior id + 1
}

// ---------- Usuários (os três perfis, iguais aos do banco) ----------
export let usuarios: Usuario[] = [
    { id: 1, nome: "Carla Mendes",  email: "carla@pi2.com",   senha: "Admin123",  perfil: "Administrador" },
    { id: 2, nome: "Rafael Souza",  email: "rafael@pi2.com",  senha: "Lider123",  perfil: "Líder de Projeto" },
    { id: 3, nome: "Juliana Costa", email: "juliana@pi2.com", senha: "Lider456",  perfil: "Líder de Projeto" },
    { id: 4, nome: "Marcos Lima",   email: "marcos@pi2.com",  senha: "Membro123", perfil: "Membro da Equipe" },
    { id: 5, nome: "Pedro Alves",   email: "pedro@pi2.com",   senha: "Membro456", perfil: "Membro da Equipe" },
    { id: 6, nome: "Julia Santos",  email: "julia@pi2.com",   senha: "Membro789", perfil: "Membro da Equipe" }
];

// ---------- Projetos ----------
export let projetos: Projeto[] = [
    { id: 1, nome: "Portal do Aluno",     descricao: "Sistema web para consulta de notas, faltas e matrícula." },
    { id: 2, nome: "App de Agendamentos", descricao: "Aplicativo para agendamento de consultas em clínicas." },
    { id: 3, nome: "Sistema de Estoque",  descricao: "Controle de entrada e saída de produtos de uma loja." }
];

// ---------- Demandas ----------
// Misturam tipo, prioridade, status, projeto, responsável (alguns em branco) e prazo
// (atrasado, próximo, distante e em branco), para testar filtros, busca, ordenação e o dashboard.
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
    {
        id: 6,
        titulo: "Exportar inventário em planilha",
        descricao: "Gerar planilha com todos os produtos e quantidades do estoque.",
        tipo: "Melhoria", prioridade: "Alta", status: "Em revisão",
        projetoId: 3, responsavelId: 5,
        dataCriacao: dataHora(-12), dataAtualizacao: dataHora(-1), prazo: data(3)
    },
    {
        id: 7,
        titulo: "Estoque fica negativo após cancelar venda",
        descricao: "Ao cancelar uma venda, a quantidade é descontada de novo em vez de voltar para o estoque.",
        tipo: "Defeito", prioridade: "Alta", status: "Aberta",
        projetoId: 3, responsavelId: 4,
        dataCriacao: dataHora(-6), dataAtualizacao: dataHora(-6), prazo: data(-2)
    },
    {
        id: 8,
        titulo: "Documentar as rotas da API de agendamentos",
        descricao: "Descrever cada rota, os parâmetros aceitos e exemplos de resposta.",
        tipo: "Documentação", prioridade: "Média", status: "Aberta",
        projetoId: 2, responsavelId: null,
        dataCriacao: dataHora(-4), dataAtualizacao: dataHora(-4), prazo: data(20)
    },
    {
        id: 9,
        titulo: "Melhorar contraste das cores no modo escuro",
        descricao: "Textos cinza ficam difíceis de ler sobre o fundo escuro.",
        tipo: "Melhoria", prioridade: "Média", status: "Em andamento",
        projetoId: 1, responsavelId: 5,
        dataCriacao: dataHora(-9), dataAtualizacao: dataHora(-3), prazo: data(15)
    },
    {
        id: 10,
        titulo: "Cadastro de fornecedores",
        descricao: "Tela para cadastrar fornecedores com CNPJ, contato e endereço.",
        tipo: "Tarefa", prioridade: "Média", status: "Concluída",
        projetoId: 3, responsavelId: 6,
        dataCriacao: dataHora(-30), dataAtualizacao: dataHora(-11), prazo: data(-10)
    },
    {
        id: 11,
        titulo: "Manual de uso para a secretaria",
        descricao: "Guia passo a passo para a secretaria lançar matrículas no portal.",
        tipo: "Documentação", prioridade: "Média", status: "Em revisão",
        projetoId: 1, responsavelId: 4,
        dataCriacao: dataHora(-14), dataAtualizacao: dataHora(-2), prazo: data(6)
    },
    {
        id: 12,
        titulo: "Mensagem de erro genérica no cadastro de paciente",
        descricao: "O formulário mostra apenas 'Erro' sem dizer qual campo está errado.",
        tipo: "Defeito", prioridade: "Média", status: "Cancelada",
        projetoId: 2, responsavelId: null,
        dataCriacao: dataHora(-25), dataAtualizacao: dataHora(-20), prazo: null
    },
    {
        id: 13,
        titulo: "Atualizar README com instruções de instalação",
        descricao: "Incluir os comandos para instalar e executar o sistema de estoque.",
        tipo: "Documentação", prioridade: "Baixa", status: "Concluída",
        projetoId: 3, responsavelId: 5,
        dataCriacao: dataHora(-18), dataAtualizacao: dataHora(-6), prazo: data(-5)
    },
    {
        id: 14,
        titulo: "Adicionar foto de perfil do aluno",
        descricao: "Permitir que o aluno envie uma foto para o próprio perfil.",
        tipo: "Melhoria", prioridade: "Baixa", status: "Aberta",
        projetoId: 1, responsavelId: null,
        dataCriacao: dataHora(-1), dataAtualizacao: dataHora(-1), prazo: null
    },
    {
        id: 15,
        titulo: "Revisar textos da tela inicial",
        descricao: "Corrigir erros de digitação e padronizar os títulos da tela inicial do aplicativo.",
        tipo: "Tarefa", prioridade: "Baixa", status: "Cancelada",
        projetoId: 2, responsavelId: 4,
        dataCriacao: dataHora(-16), dataAtualizacao: dataHora(-10), prazo: data(-1)
    },
    {
        id: 16,
        titulo: "Tela de histórico de movimentações",
        descricao: "Listar entradas e saídas de produtos com data, quantidade e usuário.",
        tipo: "Tarefa", prioridade: "Baixa", status: "Em andamento",
        projetoId: 3, responsavelId: 6,
        dataCriacao: dataHora(-6), dataAtualizacao: dataHora(-1), prazo: data(30)
    }
];

// ---------- Comentários ----------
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