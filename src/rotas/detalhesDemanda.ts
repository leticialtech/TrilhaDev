// Rotas da tela de Detalhes da Demanda e dos comentários - PI-II-TIME12
// Reunião 4 - API com Express e TypeScript | Reunião 5 - dados lidos e gravados no banco Oracle
// Autor: Nicolas Marques Linares (Aluno 5) - RA 24015266
//
// O que este arquivo faz:
// - GET  /demandas/:id             -> todos os campos de uma demanda (Documento de Visão, item 2.2.5)
// - GET  /demandas/:id/comentarios -> comentários da demanda, do mais recente para o mais antigo (item 2.2.6)
// - POST /demandas/:id/comentarios -> registra um comentário ligado à demanda e ao usuário logado,
//                                     com data e hora gravadas pelo banco (SYSTIMESTAMP)
// - PUT    /demandas/:id/comentarios/:idComentario -> edita o texto de um comentário
// - DELETE /demandas/:id/comentarios/:idComentario -> apaga um comentário
//   Editar e apagar: só quem escreveu o comentário. A data e a hora originais não mudam.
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
//   403 - sem acesso à demanda, ou tentou editar/apagar o comentário de outra pessoa
//   404 - a demanda (ou o comentário, nessa demanda) não existe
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

// HORÁRIO DE BRASÍLIA (issue #92)
// As datas são gravadas com SYSTIMESTAMP, que usa o fuso do computador onde o Oracle roda.
// No Docker esse fuso é UTC, 3 horas a mais que Brasília: um comentário feito às 16h
// aparecia como 19h. Por isso a data é convertida antes de ir para a tela:
//   FROM_TZ(coluna, <fuso do SYSTIMESTAMP>)  -> diz em que fuso a data foi gravada
//   AT TIME ZONE 'America/Sao_Paulo'         -> converte para o horário de Brasília
// Funciona com o Oracle no Docker (UTC) e com o Oracle instalado no Windows (que já está
// em Brasília: aí a conversão não muda nada). O que fica gravado no banco não muda.
function dataHoraBrasilia(coluna: string): string {
    return `TO_CHAR(FROM_TZ(${coluna}, TO_CHAR(SYSTIMESTAMP, 'TZH:TZM')) AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI:SS')`;
}

// Colunas da demanda com os nomes que o front espera (apelido entre aspas = minúsculo).
// São os mesmos nomes da listagem (GET /demandas), mais o perfil do responsável.
// As datas saem como texto: "AAAA-MM-DD" (prazo) e "AAAA-MM-DDTHH:MI:SS" (criação/atualização,
// já no horário de Brasília). O prazo é só uma data, sem hora: não precisa converter.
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
    ${dataHoraBrasilia("d.data_criacao")}     AS "dataCriacao",
    ${dataHoraBrasilia("d.data_atualizacao")} AS "dataAtualizacao",
    TO_CHAR(d.prazo, 'YYYY-MM-DD')                         AS "prazo"`;

// COMENTARIO: colunas devolvidas para cada comentário, já com o nome e o perfil do autor.
// Nunca devolve e-mail nem senha.
const COLUNAS_COMENTARIO = `
    c.id_comentario AS "id",
    c.id_demanda    AS "demandaId",
    c.texto         AS "texto",
    ${dataHoraBrasilia("c.data_hora")} AS "dataHora",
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
    // VALIDAÇÃO do texto antes de ir ao banco (mesma regra da edição de comentário)
    const validacao = validarTexto(req.body);
    if ("erro" in validacao) {
        res.status(400).json({ message: validacao.erro });
        return;
    }
    const texto = validacao.texto;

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
// PUT /demandas/:id/comentarios/:idComentario
// Edita o texto de um comentário. Só quem escreveu pode editar.
// Corpo esperado (JSON): { "texto": "..." } (mesmas regras do novo comentário)
// A data e a hora do comentário continuam as originais.
// =====================================================================
router.put("/demandas/:id/comentarios/:idComentario", async (req: Request, res: Response): Promise<void> => {
    const validacao = validarTexto(req.body);
    if ("erro" in validacao) {
        res.status(400).json({ message: validacao.erro });
        return;
    }

    const idComentario = lerId(req.params.idComentario);
    if (idComentario === null) {
        res.status(400).json({ message: "O id do comentário deve ser um número inteiro positivo" });
        return;
    }

    try {
        const acesso = await conferirAcesso(req);
        if ("message" in acesso) {
            res.status(acesso.status).json({ message: acesso.message });
            return;
        }

        const erro = await conferirAutor(acesso.demanda.id, idComentario, acesso.usuario.id, "editar");
        if (erro) {
            res.status(erro.status).json({ message: erro.message });
            return;
        }

        // UPDATE e SELECT na mesma transação: troca o texto e já lê o comentário como ficou
        const atualizado = await transacao(async (conexao) => {
            await conexao.execute(
                `UPDATE comentario
                    SET texto = :texto
                  WHERE id_comentario = :id`,
                { texto: validacao.texto, id: idComentario }
            );
            const lidos = await conexao.execute<ComentarioDetalhado>(
                `SELECT ${COLUNAS_COMENTARIO}
                   FROM comentario c
                   JOIN usuario u ON u.id_usuario = c.id_usuario
                   JOIN perfil p  ON p.id_perfil  = u.id_perfil
                  WHERE c.id_comentario = :id`,
                { id: idComentario }
            );
            return lidos.rows?.[0];
        });

        res.status(200).json(atualizado);
    } catch (erro) {
        console.error("Erro no PUT /demandas/:id/comentarios/:idComentario:", erro);
        res.status(500).json({ message: "Não foi possível editar o comentário: o banco de dados não respondeu" });
    }
});

// =====================================================================
// DELETE /demandas/:id/comentarios/:idComentario
// Apaga um comentário. Só quem escreveu pode apagar.
// (A regra de "não apagar" do escopo vale para as demandas e o histórico, itens 2.2.8 e 2.2.7;
// o comentário é uma observação de quem o escreveu.)
// =====================================================================
router.delete("/demandas/:id/comentarios/:idComentario", async (req: Request, res: Response): Promise<void> => {
    const idComentario = lerId(req.params.idComentario);
    if (idComentario === null) {
        res.status(400).json({ message: "O id do comentário deve ser um número inteiro positivo" });
        return;
    }

    try {
        const acesso = await conferirAcesso(req);
        if ("message" in acesso) {
            res.status(acesso.status).json({ message: acesso.message });
            return;
        }

        const erro = await conferirAutor(acesso.demanda.id, idComentario, acesso.usuario.id, "apagar");
        if (erro) {
            res.status(erro.status).json({ message: erro.message });
            return;
        }

        // autoCommit = true: um comando só, já fica salvo
        await executar(
            `DELETE FROM comentario
              WHERE id_comentario = :id
                AND id_demanda = :idDemanda`,
            { id: idComentario, idDemanda: acesso.demanda.id },
            true
        );

        res.status(200).json({ message: "Comentário apagado", id: idComentario });
    } catch (erro) {
        console.error("Erro no DELETE /demandas/:id/comentarios/:idComentario:", erro);
        res.status(500).json({ message: "Não foi possível apagar o comentário: o banco de dados não respondeu" });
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

// Confere o texto de um comentário (usado ao criar e ao editar).
// O corpo vem de fora do sistema: typeof garante que veio um texto (e não número, lista etc.)
// e trim() faz um texto só com espaços contar como vazio.
// Devolve o texto já sem os espaços das pontas, ou a mensagem de erro.
function validarTexto(corpo: unknown): { texto: string } | { erro: string } {
    // no Express 5, req.body fica undefined quando não vem corpo JSON
    const textoRecebido = typeof corpo === "object" && corpo !== null
        ? (corpo as Record<string, unknown>).texto
        : undefined;

    if (typeof textoRecebido !== "string" || textoRecebido.trim() === "") {
        return { erro: "O texto do comentário é obrigatório e não pode ficar vazio" };
    }
    const texto = textoRecebido.trim();

    if (texto.length < COMENTARIO_MIN) {
        return { erro: `O comentário precisa ter pelo menos ${COMENTARIO_MIN} caracteres` };
    }
    if (texto.length > COMENTARIO_MAX) {
        return { erro: `O comentário pode ter no máximo ${COMENTARIO_MAX} caracteres` };
    }
    return { texto };
}

// Antes de editar ou apagar: o comentário existe NESTA demanda e foi escrito por este usuário?
// Devolve o erro a responder (404 ou 403), ou null se estiver tudo certo.
async function conferirAutor(
    idDemanda: number,
    idComentario: number,
    idUsuario: number,
    acao: "editar" | "apagar"
): Promise<{ status: number; message: string } | null> {
    const encontrados = await executar<{ autor: number }>(
        `SELECT id_usuario AS "autor"
           FROM comentario
          WHERE id_comentario = :id
            AND id_demanda = :idDemanda`,
        { id: idComentario, idDemanda }
    );
    if (encontrados.length === 0) {
        return { status: 404, message: `Comentário ${idComentario} não encontrado nesta demanda` };
    }
    if (encontrados[0].autor !== idUsuario) {
        return { status: 403, message: `Só quem escreveu o comentário pode ${acao}` };
    }
    return null;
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
