// Rota de Edição de Demanda - PI-II-TIME12
// Reunião 5 - primeira versão (dados em memória): Luísa Moraes Miguel (Aluna 4) - RA 26000274
// Reunião 5 - versão com o banco Oracle: Letícia Leme Medeiros (Aluna 2) - RA 26001789
// Reunião 5 - registro no histórico (no ponto do gancho): Beatriz Borelli Valadares (Aluna 3) - RA 26001106
//
// O que este arquivo faz (itens 2.2.5 e 2.2.8 do Documento de Visão):
// - GET /demandas/:id: busca uma demanda no banco, para a tela de edição preencher o formulário;
// - PUT /demandas/:id: grava as alterações (título, descrição, tipo, projeto, prioridade,
//   responsável e prazo) e atualiza sozinho a data da última atualização.
//   Não existe rota de exclusão (DELETE): demanda não se apaga, se cancela (item 2.2.8).
//
// Regras:
// - a data da última atualização é sempre definida pelo banco (SYSTIMESTAMP), nunca pela tela,
//   e só muda quando alguma informação foi alterada de verdade (item 2.2.5).
//   Clicar em "Salvar" sem mudar nada não mexe na data;
// - a data de criação e o status nunca mudam por aqui;
// - o prazo não pode ser uma data no passado nem cair em feriado nacional (consultado na
//   BrasilAPI, em validacoes/validarDemanda.ts). Essas duas regras só são conferidas quando
//   o prazo foi alterado: uma demanda antiga pode ter um prazo que já venceu;
// - quem pode editar (item 2.1): o Administrador edita qualquer demanda, o Líder de Projeto
//   só as dos projetos em que participa e o Membro da Equipe não edita.
//
// Respostas:
//   200 - demanda encontrada / alterações salvas (devolve a demanda como ficou no banco)
//   400 - número da demanda inválido ou algum dado inválido (a mensagem diz qual)
//   401 - ninguém logado (a tela não mandou o cabeçalho usuario-id)
//   403 - perfil sem permissão ou usuário fora do projeto da demanda
//   404 - a demanda não existe
//   500 - o banco de dados não respondeu
//   503 - a API de feriados (BrasilAPI) não respondeu
//
// Status, cancelamento e histórico (outras funcionalidades da Reunião 5):
// - alterar o STATUS (ciclo de vida) e cancelar ficam em rotas/historicoDemanda.ts:
//   este PUT mantém o status como está;
// - as alterações de responsável, prioridade e prazo são gravadas no histórico
//   (item 2.2.7) no ponto marcado com "GANCHO" abaixo, na mesma transação da edição.

import { Router, Request, Response } from "express";
import { executar, transacao } from "../banco/conexao";
import { usuarioLogado, podeGerenciar, participaDoProjeto, usuarioNoProjeto } from "../permissoes";
import { validarCampos } from "../validacoes/validarDemanda";
import { Demanda } from "../tipos";
import { registrarHistorico, dataParaHistorico } from "../historico";

const router = Router();

// A demanda como a API devolve: os campos da interface Demanda (tipos.ts)
// e também o nome do projeto e o nome do responsável, para a tela mostrar.
type DemandaDoBanco = Demanda & { projeto: string; responsavel: string | null };

// Busca uma demanda na view VW_DEMANDA (que já junta os nomes de tipo, prioridade,
// status, projeto e responsável). As datas voltam como texto:
// - prazo no formato AAAA-MM-DD, o mesmo do campo de data da tela;
// - criação e atualização com data e hora e um "Z" no final, porque o Oracle no Docker
//   usa o horário UTC. Com o "Z", o navegador converte para o horário de Brasília.
async function buscarDemanda(id: number): Promise<DemandaDoBanco | undefined> {
    const linhas = await executar<DemandaDoBanco>(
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
                TO_CHAR(data_criacao, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "dataCriacao",
                TO_CHAR(data_atualizacao, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "dataAtualizacao"
           FROM vw_demanda
          WHERE id_demanda = :id`,
        { id }
    );
    return linhas[0]; // undefined quando a demanda não existe
}

async function projetoExiste(id: number): Promise<boolean> {
    const linhas = await executar(`SELECT 1 AS "ok" FROM projeto WHERE id_projeto = :id`, { id });
    return linhas.length > 0;
}

async function usuarioExiste(id: number): Promise<boolean> {
    const linhas = await executar(`SELECT 1 AS "ok" FROM usuario WHERE id_usuario = :id`, { id });
    return linhas.length > 0;
}

// Lê o número da demanda na URL (/demandas/4 -> 4).
// Devolve null quando não é um número inteiro positivo (ex.: /demandas/abc).
// O tipo é "string | string[]" porque é assim que o Express 5 declara os parâmetros da URL.
function lerId(texto: string | string[]): number | null {
    if (typeof texto !== "string" || !/^\d+$/.test(texto) || Number(texto) === 0) {
        return null;
    }
    return Number(texto);
}

const MENSAGEM_ID_INVALIDO = "O número da demanda deve ser um inteiro positivo. Exemplo: /demandas/1";

// GET /demandas/:id: devolve uma demanda (usada para preencher a tela de edição)
// As rotas são async porque esperam o banco. Por isso cada resposta é
// "res.status(...).json(...)" seguido de "return;" (padrão do Express 5 em rota async).
router.get("/demandas/:id", async (req: Request, res: Response): Promise<void> => {
    const id = lerId(req.params.id);
    if (id === null) {
        res.status(400).json({ message: MENSAGEM_ID_INVALIDO });
        return;
    }

    try {
        // Só quem está logado vê demandas
        const logado = await usuarioLogado(req);
        if (!logado) {
            res.status(401).json({ message: "Faça login para continuar" });
            return;
        }

        const demanda = await buscarDemanda(id);
        if (!demanda) {
            res.status(404).json({ message: "Demanda não encontrada" });
            return;
        }

        // Líder e Membro só veem as demandas dos projetos em que participam (item 2.1)
        if (!(await participaDoProjeto(logado, demanda.projetoId))) {
            res.status(403).json({ message: "Você não participa do projeto desta demanda" });
            return;
        }

        res.status(200).json(demanda);
    } catch (erro) {
        console.error("Erro no GET /demandas/:id:", erro);
        res.status(500).json({ message: "Não foi possível buscar a demanda: o banco de dados não respondeu" });
    }
});

// PUT /demandas/:id: salva as alterações de uma demanda
router.put("/demandas/:id", async (req: Request, res: Response): Promise<void> => {
    const id = lerId(req.params.id);
    if (id === null) {
        res.status(400).json({ message: MENSAGEM_ID_INVALIDO });
        return;
    }

    try {
        // PERMISSÕES (item 2.1): só Administrador e Líder de Projeto editam
        const logado = await usuarioLogado(req);
        if (!logado) {
            res.status(401).json({ message: "Faça login para continuar" });
            return;
        }
        if (!podeGerenciar(logado.perfil)) {
            res.status(403).json({ message: "Seu perfil não tem permissão para editar demandas" });
            return;
        }

        // A demanda precisa existir (404) e ser de um projeto em que o usuário participa (403)
        const atual = await buscarDemanda(id);
        if (!atual) {
            res.status(404).json({ message: "Demanda não encontrada" });
            return;
        }
        if (!(await participaDoProjeto(logado, atual.projetoId))) {
            res.status(403).json({ message: "Você não participa do projeto desta demanda" });
            return;
        }

        // VALIDAÇÕES dos campos: as mesmas do cadastro (validacoes/validarDemanda.ts),
        // incluindo prazo no passado e feriado nacional (só se o prazo foi alterado)
        let resultado;
        try {
            resultado = await validarCampos(req.body, atual.prazo);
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
        const novos = resultado.dados;

        // O projeto e o responsável escolhidos precisam existir no banco
        if (!(await projetoExiste(novos.projetoId))) {
            res.status(400).json({ message: "O projeto informado não existe" });
            return;
        }
        if (novos.projetoId !== atual.projetoId && !(await participaDoProjeto(logado, novos.projetoId))) {
            res.status(403).json({ message: "Você não participa do projeto escolhido" });
            return;
        }
        if (novos.responsavelId !== null && !(await usuarioExiste(novos.responsavelId))) {
            res.status(400).json({ message: "O responsável informado não existe" });
            return;
        }
        // O responsável precisa participar do projeto (só confere se o responsável ou o projeto mudou)
        if (novos.responsavelId !== null
            && (novos.responsavelId !== atual.responsavelId || novos.projetoId !== atual.projetoId)
            && !(await usuarioNoProjeto(novos.responsavelId, novos.projetoId))) {
            res.status(400).json({ message: "O responsável escolhido não participa do projeto da demanda" });
            return;
        }

        // Nada mudou? Então não grava, e a data da última atualização continua a mesma
        const mudou =
            novos.titulo !== atual.titulo ||
            novos.descricao !== atual.descricao ||
            novos.tipo !== atual.tipo ||
            novos.prioridade !== atual.prioridade ||
            novos.projetoId !== atual.projetoId ||
            novos.responsavelId !== atual.responsavelId ||
            novos.prazo !== atual.prazo;
        if (!mudou) {
            res.status(200).json(atual);
            return;
        }

        // [Beatriz - histórico] Nome do novo responsável, para o histórico guardar o nome da época
        // (o nome do responsável anterior já veio em "atual.responsavel")
        let nomeNovoResponsavel: string | null = null;
        if (novos.responsavelId !== null && novos.responsavelId !== atual.responsavelId) {
            const linhas = await executar<{ nome: string }>(
                `SELECT nome AS "nome" FROM usuario WHERE id_usuario = :id`,
                { id: novos.responsavelId }
            );
            nomeNovoResponsavel = linhas[0] ? linhas[0].nome : null;
        }

        // Grava as alterações. O status e a data de criação não entram no UPDATE,
        // e a data da última atualização é a hora do banco (SYSTIMESTAMP).
        // Tipo e prioridade chegam como nome ("Defeito", "Alta"); o SELECT de dentro
        // troca o nome pelo id da tabela de domínio.
        await transacao(async (conexao) => {
            await conexao.execute(
                `UPDATE demanda
                    SET titulo           = :titulo,
                        descricao        = :descricao,
                        id_tipo          = (SELECT id_tipo FROM tipo_demanda WHERE nome = :tipo),
                        id_prioridade    = (SELECT id_prioridade FROM prioridade WHERE nome = :prioridade),
                        id_projeto       = :projeto,
                        id_responsavel   = :responsavel,
                        prazo            = TO_DATE(:prazo, 'YYYY-MM-DD'),
                        data_atualizacao = SYSTIMESTAMP
                  WHERE id_demanda = :id`,
                {
                    titulo: novos.titulo,
                    descricao: novos.descricao,
                    tipo: novos.tipo,
                    prioridade: novos.prioridade,
                    projeto: novos.projetoId,
                    responsavel: novos.responsavelId, // null = sem responsável
                    prazo: novos.prazo,               // null = sem prazo
                    id
                }
            );

            // [Beatriz - histórico] GANCHO (deixado pela Letícia): registro no histórico, comparando "atual" com "novos",
            // dentro desta mesma transação: se gravar o histórico falhar, a edição é desfeita.
            // Título, descrição, tipo e projeto não entram: o escopo pede status, responsável,
            // prioridade, prazo e cancelamento (status e cancelamento ficam em historicoDemanda.ts).
            if (novos.responsavelId !== atual.responsavelId) {
                await registrarHistorico(conexao, id, logado.id, "RESPONSAVEL",
                    atual.responsavel, nomeNovoResponsavel);
            }
            if (novos.prioridade !== atual.prioridade) {
                await registrarHistorico(conexao, id, logado.id, "PRIORIDADE",
                    atual.prioridade, novos.prioridade);
            }
            if (novos.prazo !== atual.prazo) {
                await registrarHistorico(conexao, id, logado.id, "PRAZO",
                    dataParaHistorico(atual.prazo), dataParaHistorico(novos.prazo));
            }
        });

        // Devolve a demanda como ficou no banco (já com a nova data de atualização)
        res.status(200).json(await buscarDemanda(id));
    } catch (erro) {
        console.error("Erro no PUT /demandas/:id:", erro);
        res.status(500).json({ message: "Não foi possível salvar a demanda: o banco de dados não respondeu" });
    }
});

export default router;
