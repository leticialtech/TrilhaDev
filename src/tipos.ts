// Tipos de dados do sistema - PI-II-TIME12
// Reunião 4 - API com Express e TypeScript
// Autora: Sabrina Prates dos Santos (Aluna 1)
//
// O que este arquivo faz:
// Define o "molde" dos dados do sistema, avisando erros nas escritas e seguindo o Documento de Visão.
// - "type": lista os únicos valores aceitos em um campo (ex.: os 5 status).
// - "interface": diz quais campos cada registro tem (usuário, projeto, demanda, comentário).

// Ele não executa nada sozinho: serve para o TypeScript avisar, enquanto programamos,
// quando alguém escreve um valor que não existe (ex.: "Aberto" em vez de "Aberta").
// Todos os arquivos importam daqui, para o sistema usar sempre os mesmos nomes.


// Valores permitidos em cada campo 

export type Perfil = "Administrador" | "Líder de Projeto" | "Membro da Equipe";                      // perfis de usuário (Documento de Visão, item 2.1)
export type TipoDemanda = "Tarefa" | "Defeito" | "Melhoria" | "Documentação";                         // tipos de demanda (item 2.2.1)
export type Prioridade = "Crítica" | "Alta" | "Média" | "Baixa";                                     // prioridades (item 2.2.2)
export type StatusDemanda = "Aberta" | "Em andamento" | "Em revisão" | "Concluída" | "Cancelada";    // status da demanda (item 2.2.3)

// Listas para validar os dados recebidos pela API 
// Os "type" acima somem quando o código vira JavaScript, então não conseguem
// conferir o que chega numa requisição. Para isso usamos estas listas.
// Exemplo de uso numa rota: if (!TIPOS.includes(tipo)) { ...responde 400... }

export const TIPOS: TipoDemanda[] = ["Tarefa", "Defeito", "Melhoria", "Documentação"];
export const PRIORIDADES: Prioridade[] = ["Crítica", "Alta", "Média", "Baixa"];
export const STATUS: StatusDemanda[] = ["Aberta", "Em andamento", "Em revisão", "Concluída", "Cancelada"];

// Formato de cada registro 

// Usuário do sistema (projetos e usuários são pré-cadastrados)
export interface Usuario {
    id: number;
    nome: string;
    email: string;
    senha: string;   // nunca deve ser enviada nas respostas da API
    perfil: Perfil;  // só aceita um dos 3 perfis acima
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