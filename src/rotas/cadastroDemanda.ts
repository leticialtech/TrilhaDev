// Rotas de Cadastro de Demanda e Projetos - PI-II-TIME12
// Reunião 4 - API com Express e TypeScript | Autora: Luísa Moraes Miguel (Aluna 4) - RA 26000274
// Reunião 5 - cadastro lendo e gravando no banco Oracle
//
// O que este arquivo faz:
// - GET /projetos: lista os projetos do banco (usado no select das telas de cadastro e edição).
//   O Administrador vê todos; o Líder de Projeto e o Membro da Equipe veem só os projetos
//   em que participam (tabela PARTICIPACAO), porque só podem cadastrar neles.
// - POST /demandas: cadastra uma nova demanda no banco, validando os dados no servidor.
//
// Regras do POST /demandas (Documento de Visão):
// - só Administrador e Líder de Projeto cadastram (item 2.1); o Líder, só nos seus projetos;
// - título, descrição, tipo, prioridade e projeto são obrigatórios; o responsável pode
//   ficar em branco; o prazo, se informado, não pode ser passado nem feriado nacional
//   (validacoes/validarDemanda.ts, que consulta a BrasilAPI) (itens 2.2.1, 2.2.2 e 2.2.5);
// - o projeto e o responsável precisam existir no banco;
// - o status é SEMPRE "Aberta" e as datas de criação e de atualização são a hora do banco
//   (SYSTIMESTAMP), mesmo que o corpo da requisição mande outros valores (itens 2.2.3 e 2.2.5);
// - a criação fica registrada no histórico, na mesma transação (item 2.2.7).
//
// Respostas:
//   200 - projetos listados            201 - demanda criada (devolve a demanda gravada)
//   400 - algum dado inválido (a mensagem diz qual)
//   401 - ninguém logado               403 - perfil sem permissão ou fora do projeto
//   500 - o banco de dados não respondeu
//   503 - a API de feriados (BrasilAPI) não respondeu

import { Router, Request, Response } from "express";
import oracledb from "oracledb";
import { executar, transacao } from "../banco/conexao";
import { usuarioLogado, podeGerenciar, participaDoProjeto, usuarioNoProjeto } from "../permissoes";
import { validarCampos } from "../validacoes/validarDemanda";
import { registrarHistorico } from "../historico";

const router = Router(); // agrupa as rotas deste arquivo (igual ao rotas/login.ts)

// GET /projetos: devolve os projetos que o usuário logado pode usar no cadastro
// A rota é async porque espera o banco. Por isso cada resposta é "res.status(...).json(...)"
// seguido de "return;" (os tipos do Express 5 não aceitam "return res.json(...)" em rota async).
router.get("/projetos", async (req: Request, res: Response): Promise<void> => {
    try {
        const logado = await usuarioLogado(req);
        if (!logado) {
            res.status(401).json({ message: "Faça login para continuar" });
            return;
        }

        // Administrador: todos os projetos. Líder e Membro: só os projetos em que participam.
        const projetos = logado.perfil === "Administrador"
            ? await executar(
                `SELECT id_projeto AS "id", nome AS "nome", descricao AS "descricao"
                   FROM projeto
                  ORDER BY nome`
            )
            : await executar(
                `SELECT p.id_projeto AS "id", p.nome AS "nome", p.descricao AS "descricao"
                   FROM projeto p
                   JOIN participacao pa ON pa.id_projeto = p.id_projeto
                  WHERE pa.id_usuario = :idUsuario
                  ORDER BY p.nome`,
                { idUsuario: logado.id }
            );

        res.status(200).json(projetos);
    } catch (erro) {
        console.error("Erro no GET /projetos:", erro);
        res.status(500).json({ message: "Não foi possível listar os projetos: o banco de dados não respondeu" });
    }
});

// POST /demandas: grava uma demanda nova no banco
router.post("/demandas", async (req: Request, res: Response): Promise<void> => {
    try {
        // PERMISSÕES (item 2.1): só Administrador e Líder de Projeto cadastram
        const logado = await usuarioLogado(req);
        if (!logado) {
            res.status(401).json({ message: "Faça login para continuar" });
            return;
        }
        if (!podeGerenciar(logado.perfil)) {
            res.status(403).json({ message: "Seu perfil não tem permissão para cadastrar demandas" });
            return;
        }

        // VALIDAÇÕES dos campos (as mesmas da edição), incluindo prazo no passado e feriado.
        // Se a BrasilAPI não responder, validarCampos() lança um erro: responde 503.
        let resultado;
        try {
            resultado = await validarCampos(req.body);
        } catch {
            res.status(503).json({
                message: "Não foi possível consultar os feriados nacionais. Tente novamente mais tarde."
            });
            return;
        }
        if ("erro" in resultado) {
            res.status(400).json({ message: resultado.erro });
            return;
        }
        const dados = resultado.dados;

        // O projeto precisa existir no banco, e o Líder só cadastra nos projetos em que participa
        const projeto = await executar(
            `SELECT 1 AS "ok" FROM projeto WHERE id_projeto = :id`,
            { id: dados.projetoId }
        );
        if (projeto.length === 0) {
            res.status(400).json({ message: "O projeto informado não existe" });
            return;
        }
        if (!(await participaDoProjeto(logado, dados.projetoId))) {
            res.status(403).json({ message: "Você não participa do projeto escolhido" });
            return;
        }

        // O responsável (se informado) precisa existir no banco e estar ativo
        if (dados.responsavelId !== null) {
            const responsavel = await executar(
                `SELECT 1 AS "ok" FROM usuario WHERE id_usuario = :id AND ativo = 'S'`,
                { id: dados.responsavelId }
            );
            if (responsavel.length === 0) {
                res.status(400).json({ message: "O responsável informado não existe" });
                return;
            }
            // O responsável precisa participar do projeto (Letícia Leme Medeiros, RA 26001789)
            if (!(await usuarioNoProjeto(dados.responsavelId, dados.projetoId))) {
                res.status(400).json({ message: "O responsável escolhido não participa do projeto da demanda" });
                return;
            }
        }

        // INSERT e histórico na mesma transação: se um falhar, nenhum fica salvo.
        // - tipo e prioridade chegam como nome ("Defeito", "Alta"); o SELECT de dentro troca pelo id;
        // - o status é sempre "Aberta", ignorando qualquer status enviado na requisição;
        // - as datas são a hora do banco (SYSTIMESTAMP), nunca as da tela;
        // - RETURNING ... INTO devolve o id que o banco gerou para a demanda.
        const idNovo = await transacao(async (conexao) => {
            const insercao = await conexao.execute<unknown>(
                `INSERT INTO demanda (titulo, descricao, id_projeto, id_tipo, id_prioridade, id_status,
                                      id_responsavel, prazo, data_criacao, data_atualizacao)
                 VALUES (:titulo, :descricao, :projeto,
                         (SELECT id_tipo FROM tipo_demanda WHERE nome = :tipo),
                         (SELECT id_prioridade FROM prioridade WHERE nome = :prioridade),
                         (SELECT id_status FROM status_demanda WHERE nome = 'Aberta'),
                         :responsavel, TO_DATE(:prazo, 'YYYY-MM-DD'), SYSTIMESTAMP, SYSTIMESTAMP)
                 RETURNING id_demanda INTO :novoId`,
                {
                    titulo: dados.titulo,
                    descricao: dados.descricao,
                    projeto: dados.projetoId,
                    tipo: dados.tipo,
                    prioridade: dados.prioridade,
                    responsavel: dados.responsavelId, // null = sem responsável
                    prazo: dados.prazo,               // null = sem prazo
                    novoId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER }
                }
            );
            const id = (insercao.outBinds as { novoId: number[] }).novoId[0];

            // Histórico (item 2.2.7): quem criou e quando (tipo CRIACAO, novo status Aberta)
            await registrarHistorico(conexao, id, logado.id, "CRIACAO", null, "Aberta");
            return id;
        });

        // Devolve a demanda como ficou no banco, com os nomes de tipo, projeto etc. (view VW_DEMANDA)
        const criada = await executar(
            `SELECT id_demanda     AS "id",
                    titulo         AS "titulo",
                    descricao      AS "descricao",
                    tipo           AS "tipo",
                    prioridade     AS "prioridade",
                    status         AS "status",
                    id_projeto     AS "projetoId",
                    projeto        AS "projeto",
                    id_responsavel AS "responsavelId",
                    responsavel    AS "responsavel",
                    TO_CHAR(prazo, 'YYYY-MM-DD') AS "prazo",
                    TO_CHAR(data_criacao, 'YYYY-MM-DD"T"HH24:MI:SS') AS "dataCriacao",
                    TO_CHAR(data_atualizacao, 'YYYY-MM-DD"T"HH24:MI:SS') AS "dataAtualizacao"
               FROM vw_demanda
              WHERE id_demanda = :id`,
            { id: idNovo }
        );

        // 201 Created: a demanda foi gravada
        res.status(201).json(criada[0]);
    } catch (erro) {
        console.error("Erro no POST /demandas:", erro);
        res.status(500).json({ message: "Não foi possível cadastrar a demanda: o banco de dados não respondeu" });
    }
});

export default router;
