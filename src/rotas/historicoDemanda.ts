// Rotas de Status, Cancelamento e Histórico da Demanda - PI-II-TIME12
// Reunião 5 - Escopo para a banca
// Autora: Beatriz Borelli Valadares (Aluna 3) - RA 26001106
//
// O que este arquivo faz:
// - PATCH /demandas/:id/status     -> muda o status da demanda seguindo o ciclo de vida.
//                                     Mandar { "status": "Cancelada" } cancela a demanda.
//                                     Grava a mudança no histórico, na mesma transação.
// - GET   /demandas/:id/historico  -> lista o histórico da demanda, do mais recente para o mais antigo.
//
// Regras (usam as funções em src/permissoes.ts):
// - ciclo de vida (2.2.4): Aberta -> Em andamento -> Em revisão -> Concluída;
//   Em revisão pode voltar para Em andamento; não conclui direto de Em andamento
//   nem volta para Aberta; cancela em qualquer status, menos Concluída (transicaoValida);
// - perfis (2.1): Administrador e Líder de Projeto fazem todas as mudanças; o Membro da
//   Equipe só nas demandas em que é o responsável, de Aberta para Em andamento e de
//   Em andamento para Em revisão, e não cancela (podeMudarStatus);
// - acesso: Líder e Membro só mexem nas demandas dos projetos em que participam
//   ou em que são o responsável (mesma regra da tela de detalhes);
// - não existe exclusão: cancelar é só mudar o status para Cancelada (2.2.8);
// - o histórico nunca é apagado (2.2.7): não existe rota para alterar ou apagar.
//
// Respostas (sempre em JSON; erros no formato { "message": "..." }):
//   200 - status alterado / histórico consultado
//   400 - id inválido, status inválido ou mudança fora do ciclo de vida
//   401 - ninguém logado            403 - sem acesso à demanda ou perfil sem permissão
//   404 - a demanda não existe      500 - o banco de dados não respondeu

import { Router, Request, Response } from "express";
import { executar, transacao, dataHoraBrasilia } from "../banco/conexao";
import { usuarioLogado, participaDoProjeto, transicaoValida, podeMudarStatus, UsuarioLogado } from "../permissoes";
import { registrarHistorico } from "../historico";
import { STATUS, StatusDemanda } from "../tipos";

const router = Router(); // agrupa as rotas deste arquivo (igual ao rotas/login.ts)

// O que precisamos da demanda para conferir as regras
type DemandaStatus = {
    id: number;
    status: StatusDemanda;
    projetoId: number;
    responsavelId: number | null;
};

// Cada linha do histórico, já com o nome de quem alterou
type LinhaHistorico = {
    id: number;
    tipo: string;
    valorAnterior: string | null;
    valorNovo: string | null;
    dataHora: string;
    usuarioId: number;
    usuario: string;
};

// Resultado das conferências comuns às duas rotas:
// ou a demanda e o usuário (deu tudo certo), ou o erro que a rota deve responder.
type Acesso =
    | { demanda: DemandaStatus; usuario: UsuarioLogado }
    | { status: number; message: string };

// =====================================================================
// PATCH /demandas/:id/status
// Corpo esperado (JSON): { "status": "Em andamento" }
// A rota é async porque espera o banco. Por isso cada resposta é "res.status(...).json(...)"
// seguido de "return;" (os tipos do Express 5 não aceitam "return res.json(...)" em rota async).
// =====================================================================
router.patch("/demandas/:id/status", async (req: Request, res: Response): Promise<void> => {
    // VALIDAÇÃO do status recebido, antes de ir ao banco
    const corpo: unknown = req.body; // no Express 5, fica undefined quando não vem corpo JSON
    const recebido = typeof corpo === "object" && corpo !== null
        ? (corpo as Record<string, unknown>).status
        : undefined;

    if (typeof recebido !== "string" || recebido.trim() === "") {
        res.status(400).json({ message: "Informe o novo status" });
        return;
    }
    const novo = recebido.trim();
    if (!(STATUS as string[]).includes(novo)) {
        res.status(400).json({ message: "Status inválido. Use: " + STATUS.join(", ") });
        return;
    }
    const novoStatus = novo as StatusDemanda;

    try {
        // Confere id, login, se a demanda existe e se o usuário pode vê-la (função lá embaixo).
        // Se voltou com "message", deu algum problema: responde o erro e para aqui.
        const acesso = await conferirAcesso(req);
        if ("message" in acesso) {
            res.status(acesso.status).json({ message: acesso.message });
            return;
        }
        const { demanda, usuario } = acesso;
        const atual = demanda.status;

        // CICLO DE VIDA (item 2.2.4)
        if (novoStatus === atual) {
            res.status(400).json({ message: `A demanda já está com o status ${atual}` });
            return;
        }
        if (!transicaoValida(atual, novoStatus)) {
            res.status(400).json({ message: mensagemTransicaoInvalida(atual, novoStatus) });
            return;
        }

        // PERFIL (item 2.1): o que cada perfil pode mudar
        if (!podeMudarStatus(usuario, atual, demanda.responsavelId, novoStatus)) {
            res.status(403).json({ message: mensagemSemPermissao(usuario, novoStatus) });
            return;
        }

        // Muda o status e grava o histórico juntos: se um falhar, nenhum fica salvo.
        // O status chega como nome ("Em andamento"); o SELECT de dentro troca pelo id.
        // A data da última atualização é a hora do banco (SYSTIMESTAMP), nunca da tela.
        await transacao(async (conexao) => {
            await conexao.execute(
                `UPDATE demanda
                    SET id_status        = (SELECT id_status FROM status_demanda WHERE nome = :status),
                        data_atualizacao = SYSTIMESTAMP
                  WHERE id_demanda = :id`,
                { status: novoStatus, id: demanda.id }
            );

            // Cancelar fica registrado como CANCELAMENTO; as outras mudanças, como STATUS
            const tipo = novoStatus === "Cancelada" ? "CANCELAMENTO" : "STATUS";
            await registrarHistorico(conexao, demanda.id, usuario.id, tipo, atual, novoStatus);
        });

        res.status(200).json({
            message: novoStatus === "Cancelada"
                ? "Demanda cancelada"
                : `Status alterado de ${atual} para ${novoStatus}`,
            id: demanda.id,
            statusAnterior: atual,
            status: novoStatus
        });
    } catch (erro) {
        console.error("Erro no PATCH /demandas/:id/status:", erro);
        res.status(500).json({ message: "Não foi possível alterar o status: o banco de dados não respondeu" });
    }
});

// =====================================================================
// GET /demandas/:id/historico
// Lista o histórico da demanda, do mais recente para o mais antigo (mesma ordem
// dos comentários na tela). Se ainda não houver alterações, devolve [].
// =====================================================================
router.get("/demandas/:id/historico", async (req: Request, res: Response): Promise<void> => {
    try {
        // Mesmas conferências do PATCH: só vê o histórico quem pode ver a demanda
        const acesso = await conferirAcesso(req);
        if ("message" in acesso) {
            res.status(acesso.status).json({ message: acesso.message });
            return;
        }

        // Busca as alterações junto com o NOME de quem alterou (JOIN com USUARIO).
        // Data e hora no horário de Brasília (dataHoraBrasilia, em banco/conexao.ts) - Letícia, 27/11
        const lista = await executar<LinhaHistorico>(
            `SELECT h.id_historico   AS "id",
                    h.tipo_alteracao AS "tipo",
                    h.valor_anterior AS "valorAnterior",
                    h.valor_novo     AS "valorNovo",
                    ${dataHoraBrasilia("h.data_hora")} AS "dataHora",
                    u.id_usuario     AS "usuarioId",
                    u.nome           AS "usuario"
               FROM historico h
               JOIN usuario u ON u.id_usuario = h.id_usuario
              WHERE h.id_demanda = :idDemanda
              ORDER BY h.data_hora DESC, h.id_historico DESC`,
            { idDemanda: acesso.demanda.id }
        );
        res.status(200).json(lista);
    } catch (erro) {
        console.error("Erro no GET /demandas/:id/historico:", erro);
        res.status(500).json({ message: "Não foi possível carregar o histórico: o banco de dados não respondeu" });
    }
});

// =====================================================================
// FUNÇÕES DE APOIO
// =====================================================================

// Converte o :id da URL em número inteiro positivo. Devolve null se não for válido.
//   "2" -> 2   |   "abc" -> null   |   "0" -> null   |   "1.5" -> null
function lerId(valor: unknown): number | null {
    const texto = String(valor);
    if (!/^[1-9][0-9]{0,9}$/.test(texto)) {
        return null;
    }
    return Number(texto);
}

// Conferências feitas nas duas rotas, nesta ordem:
//   1. o :id é um número válido?            se não, 400
//   2. tem alguém logado (usuario-id)?      se não, 401
//   3. a demanda existe?                    se não, 404
//   4. esse usuário pode ver a demanda?     se não, 403
// Se o banco falhar, o erro sobe para o try/catch da rota (resposta 500).
async function conferirAcesso(req: Request): Promise<Acesso> {
    const id = lerId(req.params.id);
    if (id === null) {
        return { status: 400, message: "O id da demanda deve ser um número inteiro positivo" };
    }

    const usuario = await usuarioLogado(req);
    if (!usuario) {
        return { status: 401, message: "Faça login para continuar" };
    }

    const encontradas = await executar<DemandaStatus>(
        `SELECT id_demanda     AS "id",
                status         AS "status",
                id_projeto     AS "projetoId",
                id_responsavel AS "responsavelId"
           FROM vw_demanda
          WHERE id_demanda = :id`,
        { id }
    );
    const demanda = encontradas[0];
    if (!demanda) {
        return { status: 404, message: `Demanda ${id} não encontrada` };
    }

    // Item 2.1: o Administrador vê tudo (participaDoProjeto já devolve true para ele);
    // os outros perfis, as demandas dos seus projetos e as que estão sob sua responsabilidade.
    const ehResponsavel = demanda.responsavelId === usuario.id;
    if (!ehResponsavel && !(await participaDoProjeto(usuario, demanda.projetoId))) {
        return { status: 403, message: "Você não participa do projeto desta demanda" };
    }

    return { demanda, usuario };
}

// Mensagens claras para as regras do ciclo de vida citadas no escopo (2.2.4)
function mensagemTransicaoInvalida(atual: StatusDemanda, novo: StatusDemanda): string {
    if (atual === "Concluída" && novo === "Cancelada") {
        return "Uma demanda Concluída não pode ser cancelada";
    }
    if (atual === "Concluída" || atual === "Cancelada") {
        return `Uma demanda ${atual} não pode mais mudar de status`;
    }
    if (atual === "Em andamento" && novo === "Concluída") {
        return "Uma demanda Em andamento não pode ser concluída diretamente: ela precisa passar por Em revisão";
    }
    if (novo === "Aberta") {
        return `Uma demanda ${atual} não pode voltar para Aberta`;
    }
    return `Não é permitido mudar o status de ${atual} para ${novo}`;
}

// Mensagens para quando o perfil não pode fazer a mudança (2.1)
function mensagemSemPermissao(usuario: UsuarioLogado, novo: StatusDemanda): string {
    if (novo === "Cancelada") {
        return "O perfil Membro da Equipe não pode cancelar demandas";
    }
    if (usuario.perfil === "Membro da Equipe") {
        return "O Membro da Equipe só muda o status das demandas em que é o responsável, " +
               "de Aberta para Em andamento e de Em andamento para Em revisão";
    }
    return "Seu perfil não tem permissão para esta mudança de status";
}

export default router;