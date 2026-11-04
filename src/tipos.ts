// Tipos de dados do sistema - PI-II-TIME12
// Reunião 4 - API com Express e TypeScript 
// Autora: Sabrina Prates dos Santos
//
// O que este arquivo faz:
// Define o "molde" dos dados do sistema, avisando erros nas escritas e seguindo o Documento de Visão.
// - "type": lista os únicos valores aceitos em um campo (ex.: os 5 status).
// - "interface": diz quais campos cada registro tem (usuário, projeto, demanda, comentário).



//Valores permitidos em cada campo


export type Perfil = "Administrador" | "Líder de Projeto" | "Membro da Equipe";
export type TipoDemanda = "Tarefa" | "Defeito" | "Melhoria" | "Documentação";
export type Prioridade = "Crítica" | "Alta" | "Média" | "Baixa";
export type StatusDemanda = "Aberta" | "Em andamento" | "Em revisão" | "Concluída" | "Cancelada";

// Listas para validar os dados recebidos pela API 
// Os "type" acima somem quando o código vira JavaScript, então não conseguem
// conferir o que chega numa requisição. Para isso usamos estas listas.

export const TIPOS: TipoDemanda[] = ["Tarefa", "Defeito", "Melhoria", "Documentação"];
export const PRIORIDADES: Prioridade[] = ["Crítica", "Alta", "Média", "Baixa"];
export const STATUS: StatusDemanda[] = ["Aberta", "Em andamento", "Em revisão", "Concluída", "Cancelada"];

//  Formato de cada registro 

// Usuário do sistema (projetos e usuários são pré-cadastrados)
export interface Usuario {
    id: number;
    nome: string;
    email: string;
    senha: string; 
    perfil: Perfil;
}

// Projeto ao qual as demandas pertencem
export interface Projeto {
    id: number;
    nome: string;
    descricao: string;
}

// Demanda: principal registro do sistema 
export interface Demanda {
    id: number;
    titulo: string;
    descricao: string;
    tipo: TipoDemanda;
    prioridade: Prioridade;
    status: StatusDemanda;
    projetoId: number;               // id do projeto (obrigatório)
    responsavelId: number | null;    // id do usuário responsável; null = sem responsável
    dataCriacao: string;             // data e hora (ISO), preenchida pelo servidor
    dataAtualizacao: string;         // data e hora (ISO), preenchida pelo servidor
    prazo: string | null;            // "AAAA-MM-DD"; null = sem prazo
}

// Comentário de uma demanda 
export interface Comentario {
    id: number;
    demandaId: number;  // id da demanda comentada
    usuarioId: number;  // id do usuário que comentou
    texto: string;
    dataHora: string;   // data e hora (ISO), preenchida pelo servidor
}