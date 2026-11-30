// Perfis e permissões - PI-II-TIME12
// Reunião 5 - Escopo para a banca 
//  Autora: Sabrina Prates dos Santos
//  usuarioNoProjeto() (responsável precisa ser do projeto): Letícia Leme Medeiros, RA 26001789

// Reúne as regras do que cada perfil pode fazer (Documento de Visão, item 2.1)
// e do ciclo de vida do status (item 2.2.4). Quem está logado e de quais
// projetos cada um participa vêm do banco (tabelas USUARIO, PERFIL e PARTICIPACAO).



import { Request } from "express";
import { getConn } from "./db";
import { Perfil, StatusDemanda } from "./tipos";

// Dados de quem está logado (sem a senha)
export interface UsuarioLogado {
    id: number;
    nome: string;
    perfil: Perfil;
}

// Descobre quem está fazendo a requisição pelo cabeçalho "usuario-id"
// (a tela envia pelo criarCabecalhos() do sessao.js) e busca essa pessoa no banco.
// Devolve undefined se ninguém estiver logado ou se o usuário estiver desativado.
export async function usuarioLogado(req: Request): Promise<UsuarioLogado | undefined> {
    const id = Number(req.header("usuario-id")); // o cabeçalho chega como texto
    if (!id) {
        return undefined;
    }

    let conn;
    try {
        conn = await getConn();
        const result = await conn.execute(
            `SELECT u.id_usuario AS "id", u.nome AS "nome", p.nome AS "perfil"
               FROM usuario u
               JOIN perfil p ON p.id_perfil = u.id_perfil
              WHERE u.id_usuario = :id
                AND u.ativo = 'S'`,
            { id }
        );
        const usuario: any = result.rows?.[0]; // undefined se não encontrar
        return usuario;
    } finally {
        if (conn) conn.close(); // devolve a conexão ao pool, mesmo se der erro
    }
}

// Administrador e Líder de Projeto gerenciam as demandas: criar, editar,
// mudar responsável, prioridade e prazo, cancelar e ver a lista de usuários.
// O Membro da Equipe não pode fazer essas ações.
export function podeGerenciar(perfil: Perfil): boolean {
    return perfil === "Administrador" || perfil === "Líder de Projeto";
}

// Líder de Projeto e Membro da Equipe só acessam os projetos em que participam
// (tabela PARTICIPACAO). O Administrador acessa todos.
export async function participaDoProjeto(usuario: UsuarioLogado, idProjeto: number): Promise<boolean> {
    if (usuario.perfil === "Administrador") {
        return true;
    }

    let conn;
    try {
        conn = await getConn();
        const result = await conn.execute(
            `SELECT COUNT(*) AS "total"
               FROM participacao
              WHERE id_usuario = :idUsuario
                AND id_projeto = :idProjeto`,
            { idUsuario: usuario.id, idProjeto }
        );
        const linha: any = result.rows?.[0]; // rows
        return linha.total > 0;
    } finally {
        if (conn) conn.close();
    }
}

// O responsável de uma demanda precisa participar do projeto dela (vale para todos os perfis)
export async function usuarioNoProjeto(idUsuario: number, idProjeto: number): Promise<boolean> {
    let conn;
    try {
        conn = await getConn();
        const result = await conn.execute(
            `SELECT COUNT(*) AS "total"
               FROM participacao
              WHERE id_usuario = :idUsuario
                AND id_projeto = :idProjeto`,
            { idUsuario, idProjeto }
        );
        const linha: any = result.rows?.[0];
        return linha.total > 0; 
    } finally {
        if (conn) conn.close();
    }
}

// Ciclo de vida do status: para cada status, para onde a demanda pode ir
// (Record<StatusDemanda, StatusDemanda[]> = cada status tem uma lista de status)
const PROXIMOS_STATUS: Record<StatusDemanda, StatusDemanda[]> = {
    "Aberta":       ["Em andamento", "Cancelada"],
    "Em andamento": ["Em revisão", "Cancelada"],                // não conclui direto nem volta para Aberta
    "Em revisão":   ["Concluída", "Em andamento", "Cancelada"], // pode voltar para Em andamento
    "Concluída":    [],                                         // concluída não muda mais
    "Cancelada":    []
};

// Responde se o ciclo de vida permite ir de um status para outro.
// Na rota: se for false, responder 400 (mudança de status inválida).
export function transicaoValida(atual: StatusDemanda, novo: StatusDemanda): boolean {
    return PROXIMOS_STATUS[atual].includes(novo);
}

// Responde se este usuário pode fazer esta mudança de status.
// statusAtual e idResponsavel vêm da demanda no banco (colunas status e id_responsavel da VW_DEMANDA).
// Na rota: se for false, responder 403 (sem permissão).
export function podeMudarStatus(usuario: UsuarioLogado, statusAtual: StatusDemanda,
                                idResponsavel: number | null, novo: StatusDemanda): boolean {
    // Administrador e Líder de Projeto fazem todas as mudanças do ciclo de vida
    if (podeGerenciar(usuario.perfil)) {
        return true;
    }

    // Membro da Equipe: só nas demandas em que ele é o responsável...
    if (idResponsavel !== usuario.id) {
        return false;
    }

    // ...e só de Aberta para Em andamento ou de Em andamento para Em revisão
    if (statusAtual === "Aberta" && novo === "Em andamento") {
        return true;
    }
    if (statusAtual === "Em andamento" && novo === "Em revisão") {
        return true;
    }
    return false;
}