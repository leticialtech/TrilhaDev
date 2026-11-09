// Rotas da tela de Detalhes da Demanda e dos comentários - PI-II-TIME12
// Reunião 4 - API com Express e TypeScript | Reunião 5 - dados lidos e gravados no banco Oracle
// Autor: Nicolas Marques Linares (Aluno 5) - RA 24015266
//
// O que este arquivo faz:
// - GET  /demandas/:id             -> todos os campos de uma demanda (Documento de Visão, item 2.2.5)
// - GET  /demandas/:id/comentarios -> comentários da demanda, do mais recente para o mais antigo (item 2.2.6)
// - POST /demandas/:id/comentarios -> registra um comentário ligado à demanda e ao usuário logado,
//                                     com data e hora gravadas pelo banco (SYSTIMESTAMP)
//
// Quem está logado vem do cabeçalho "usuario-id", que a tela envia pelo criarCabecalhos()
// do JS/sessao.js. As regras de acesso por perfil (item 2.1) usam as funções de src/permissoes.ts:
// - Administrador vê todas as demandas;
// - Líder de Projeto e Membro da Equipe veem as demandas dos projetos em que participam
//   e as demandas em que são o responsável.
// Os três perfis podem registrar comentários nas demandas que conseguem ver.
//
// Respostas (sempre em JSON; erros no formato { "message": "..." }, igual às outras rotas):
//   200 - consulta feita            201 - comentário registrado
//   400 - id ou texto inválido      401 - ninguém logado
//   403 - sem acesso à demanda      404 - a demanda não existe
//   500 - o banco de dados não respondeu
//
// Tabelas usadas: VW_DEMANDA (mesma view da listagem e do dashboard), USUARIO, PERFIL e COMENTARIO.
// ATENÇÃO: os nomes das colunas da tabela COMENTARIO (id_comentario, texto, data_hora, id_demanda,
// id_usuario) seguem o padrão das outras tabelas do grupo. Se o script do banco usar outros nomes,
// ajuste só os SQLs marcados com "COMENTARIO" abaixo.

import { Router, Request, Response } from "express";
import oracledb from "oracledb";
import { executar, transacao } from "../banco/conexao";
import { usuarioLogado, participaDoProjeto, UsuarioLogado } from "../permissoes";

const router = Router(); // agrupa as rotas deste arquivo (igual ao rotas/login.ts)

// Mesmos limites da validação da tela (JS/detalhes_demanda.js).
// A API confere de novo porque a requisição pode não vir das telas do sistema.
const COMENTARIO_MIN = 5;
const COMENTARIO_MAX = 500;

// Colunas da demanda com os nomes que o front espera (apelido entre aspas = minúsculo).
// São os mesmos nomes da listagem (GET /demandas), mais o perfil do responsável.
// As datas saem como texto: "AAAA-MM-DD" (prazo) e "AAAA-MM-DDTHH:MI:SS" (criação/atualização).
const COLUNAS_DEMANDA = `
    d.id_demanda     AS "id",
    d.titulo         AS "titulo",
    d.descricao      AS "descricao",
    d.tipo           AS "tipo",
    d.prioridade     AS "prioridade",
    d.status         AS "status",
    d.id_projeto     AS "projetoId",
    d.projeto        AS "projeto",
    d.id_responsavel AS "responsavelId",
    d.responsavel    AS "responsavel",
    p.nome           AS "responsavelPerfil",
    TO_CHAR(d.data_criacao, 'YYYY-MM-DD"T"HH24:MI:SS')     AS "dataCriacao",
    TO_CHAR(d.data_atualizacao, 'YYYY-MM-DD"T"HH24:MI:SS') AS "dataAtualizacao",
    TO_CHAR(d.prazo, 'YYYY-MM-DD')                         AS "prazo"`;

// COMENTARIO: colunas devolvidas para cada comentário, já com o nome e o perfil do autor.
// Nunca devolve e-mail nem senha.
const COLUNAS_COMENTARIO = `
    c.id_comentario AS "id",
    c.id_demanda    AS "demandaId",
    c.texto         AS "texto",
    TO_CHAR(c.data_hora, 'YYYY-MM-DD"T"HH24:MI:SS') AS "dataHora",
    u.id_usuario    AS "usuarioId",
    u.nome          AS "usuario",
    p.nome          AS "perfil"`;

// Formato de cada demanda devolvida
type DemandaDetalhada = {
    id: number;
    titulo: string;
    descricao: string;
    tipo: string;
    prioridade: string;
    status: string;
    projetoId: number;
    projeto: string;
    responsavelId: number | null;     // null = demanda ainda sem responsável
    responsavel: string | null;
    responsavelPerfil: string | null;
    dataCriacao: string;
    dataAtualizacao: string;
    prazo: string | null;             // null = sem prazo definido
};

// Formato de cada comentário devolvido
type ComentarioDetalhado = {
    id: number;
    demandaId: number;
    texto: string;
    dataHora: string;
    usuarioId: number;
    usuario: string;
    perfil: string;
};

// Resultado das conferências comuns às três rotas:
// ou a demanda e o usuário (deu tudo certo), ou o erro que já deve ser respondido.
type Acesso =
    | { demanda: DemandaDetalhada; usuario: UsuarioLogado }
    | { status: number; message: string };

// =====================================================================
// GET /demandas/:id
// Retorna todos os campos de uma demanda, ou 404 se ela não existir.
// A rota é async porque espera o banco. Por isso cada resposta é "res.status(...).json(...)"
// seguido de "return;" (os tipos do Express 5 não aceitam "return res.json(...)" em rota async).
// =====================================================================
router.get("/demandas/:id", async (req: Request, res: Response): Promise<void> => {
    try {
        const acesso = await conferirAcesso(req);
        if ("message" in acesso) {
            res.status(acesso.status).json({ message: acesso.message });
            return;
        }
        res.status(200).json(acesso.demanda);
    } catch (erro) {
        console.error("Erro no GET /demandas/:id:", erro);
        res.status(500).json({ message: "Não foi possível carregar a demanda: o banco de dados não respondeu" });
    }
});

// =====================================================================
// GET /demandas/:id/comentarios
// Lista os comentários da demanda, do mais recente para o mais antigo (mesma ordem da tela).
// Se a demanda não tiver comentários, devolve [].
// =====================================================================
router.get("/demandas/:id/comentarios", async (req: Request, res: Response): Promise<void> => {
    try {
        const acesso = await conferirAcesso(req);
        if ("message" in acesso) {
            res.status(acesso.status).json({ message: acesso.message });
            return;
        }

        // COMENTARIO: busca os comentários desta demanda com o autor de cada um
        const lista = await executar<ComentarioDetalhado>(
            `SELECT ${COLUNAS_COMENTARIO}
               FROM comentario c
               JOIN usuario u ON u.id_usuario = c.id_usuario
               JOIN perfil p  ON p.id_perfil  = u.id_perfil
              WHERE c.id_demanda = :idDemanda
              ORDER BY c.data_hora DESC, c.id_comentario DESC`,
            { idDemanda: acesso.demanda.id }
        );
        res.status(200).json(lista);
    } catch (erro) {
        console.error("Erro no GET /demandas/:id/comentarios:", erro);
        res.status(500).json({ message: "Não foi possível carregar os comentários: o banco de dados não respondeu" });
    }
});

// =====================================================================
// POST /demandas/:id/comentarios
// Registra um comentário ligado à demanda e ao usuário logado (item 2.2.6).
// Corpo esperado (JSON): { "texto": "..." }
// O autor vem do cabeçalho "usuario-id" e a data e a hora vêm do banco: qualquer outro
// campo enviado (id, dataHora, usuarioId...) é ignorado.
// =====================================================================
router.post("/demandas/:id/comentarios", async (req: Request, res: Response): Promise<void> => {
    // VALIDAÇÃO do texto antes de ir ao banco.
    // O corpo vem de fora do sistema: typeof garante que veio um texto (e não número, lista etc.)
    // e trim() faz um texto só com espaços contar como vazio.
    const corpo: unknown = req.body; // no Express 5, fica undefined quando não vem corpo JSON
    const textoRecebido = typeof corpo === "object" && corpo !== null
        ? (corpo as Record<string, unknown>).texto
        : undefined;

    if (typeof textoRecebido !== "string" || textoRecebido.trim() === "") {
        res.status(400).json({ message: "O texto do comentário é obrigatório e não pode ficar vazio" });
        return;
    }
    const texto = textoRecebido.trim();
    if (texto.length < COMENTARIO_MIN) {
        res.status(400).json({ message: `O comentário precisa ter pelo menos ${COMENTARIO_MIN} caracteres` });
        return;
    }
    if (texto.length > COMENTARIO_MAX) {
        res.status(400).json({ message: `O comentário pode ter no máximo ${COMENTARIO_MAX} caracteres` });
        return;
    }

    try {
        const acesso = await conferirAcesso(req);
        if ("message" in acesso) {
            res.status(acesso.status).json({ message: acesso.message });
            return;
        }

        // INSERT e SELECT na mesma transação: grava o comentário e já lê ele de volta,
        // com o nome do autor e a data e hora que o banco registrou.
        const novo = await transacao(async (conexao) => {
            // COMENTARIO: SYSTIMESTAMP = data e hora do servidor do banco, nunca do cliente.
            // RETURNING ... INTO devolve o id que o banco gerou para o comentário.
            const insercao = await conexao.execute<unknown>(
                `INSERT INTO comentario (texto, data_hora, id_demanda, id_usuario)
                 VALUES (:texto, SYSTIMESTAMP, :idDemanda, :idUsuario)
                 RETURNING id_comentario INTO :novoId`,
                {
                    texto,
                    idDemanda: acesso.demanda.id,
                    idUsuario: acesso.usuario.id,
                    novoId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER }
                }
            );
            const saida = insercao.outBinds as { novoId: number[] };

            const lidos = await conexao.execute<ComentarioDetalhado>(
                `SELECT ${COLUNAS_COMENTARIO}
                   FROM comentario c
                   JOIN usuario u ON u.id_usuario = c.id_usuario
                   JOIN perfil p  ON p.id_perfil  = u.id_perfil
                  WHERE c.id_comentario = :id`,
                { id: saida.novoId[0] }
            );
            return lidos.rows?.[0];
        });

        // 201 Created: o comentário foi registrado. Devolve ele já completo para a tela.
        res.status(201).json(novo);
    } catch (erro) {
        console.error("Erro no POST /demandas/:id/comentarios:", erro);
        res.status(500).json({ message: "Não foi possível registrar o comentário: o banco de dados não respondeu" });
    }
});

// =====================================================================
// FUNÇÕES DE APOIO
// =====================================================================

// Converte o :id da URL em número inteiro positivo. Devolve null se não for válido.
//   "2" -> 2   |   "abc" -> null   |   "0" -> null   |   "1.5" -> null   |   "007" -> null
function lerId(valor: unknown): number | null {
    const texto = String(valor);
    if (!/^[1-9][0-9]{0,9}$/.test(texto)) { // só dígitos, sem zero à esquerda, até 10 dígitos
        return null;
    }
    return Number(texto);
}

// Conferências feitas nas três rotas, nesta ordem:
//   1. o :id é um número válido?            se não, 400
//   2. tem alguém logado (usuario-id)?      se não, 401
//   3. a demanda existe?                    se não, 404
//   4. esse usuário pode ver a demanda?     se não, 403
// Devolve a demanda e o usuário, ou o erro que a rota deve responder.
// Se o banco falhar, o erro sobe para o try/catch da rota (resposta 500).
async function conferirAcesso(req: Request): Promise<Acesso> {
    const id = lerId(req.params.id);
    if (id === null) {
        return { status: 400, message: "O id da demanda deve ser um número inteiro positivo" };
    }

    const usuario = await usuarioLogado(req);
    if (!usuario) {
        return { status: 401, message: "Faça login para acessar a demanda" };
    }

    // LEFT JOIN: a demanda pode estar sem responsável (item 2.2.5), e mesmo assim deve aparecer
    const encontradas = await executar<DemandaDetalhada>(
        `SELECT ${COLUNAS_DEMANDA}
           FROM vw_demanda d
           LEFT JOIN usuario u ON u.id_usuario = d.id_responsavel
           LEFT JOIN perfil p  ON p.id_perfil  = u.id_perfil
          WHERE d.id_demanda = :id`,
        { id }
    );
    const demanda = encontradas[0];
    if (!demanda) {
        return { status: 404, message: `Demanda ${id} não encontrada` };
    }

    // Regras do item 2.1: o Administrador vê tudo (participaDoProjeto já devolve true para ele);
    // os outros perfis veem as demandas dos seus projetos e as que estão sob sua responsabilidade.
    const ehResponsavel = demanda.responsavelId === usuario.id;
    if (!ehResponsavel && !(await participaDoProjeto(usuario, demanda.projetoId))) {
        return { status: 403, message: "Seu perfil não tem acesso a esta demanda: você não participa do projeto dela" };
    }

    return { demanda, usuario };
}

export default router;
