// Rotas da tela de Dashboard - PI-II-TIME12
// Reunião 4 - rota GET /dashboard | Reunião 5 - dados lidos do banco Oracle
// Autora: Letícia Leme Medeiros RA 26001789
//
// O que a rota devolve (item 2.4 do Documento de Visão):
// - total de demandas e quantidades por status, por prioridade e por tipo;
// - a lista das demandas críticas em aberto;
// - a lista das demandas próximas do prazo de finalização.
//
// Critérios definidos pela equipe:
// - "em aberto": demanda que ainda não foi concluída nem cancelada,
//   ou seja, com status Aberta, Em andamento ou Em revisão;
// - "próxima do prazo": demanda em aberto cujo prazo de finalização vence
//   entre hoje e os próximos 7 dias (contando hoje e o 7º dia).
//   Demandas sem prazo ou com o prazo já vencido não entram nessa lista.
//
// Permissão (item 2.1, 26/11): precisa de login (cabeçalho usuario-id). O Administrador vê
// todos os projetos; Líder e Membro, só os projetos em que participam e as demandas atribuídas a eles.
//
// Parâmetro opcional na URL:
//   GET /dashboard            -> indicadores dos projetos que a pessoa pode ver
//   GET /dashboard?projeto=2  -> indicadores só do projeto 2
//
// Respostas:
//   200 - indicadores calculados
//   400 - "projeto" não é um número inteiro positivo
//   401 - ninguém logado
//   403 - a pessoa não participa do projeto informado
//   404 - o projeto informado não existe
//   500 - o banco de dados não respondeu

import { Router, Request, Response } from "express";
import { executar } from "../banco/conexao";
import { STATUS, PRIORIDADES, TIPOS } from "../tipos";
import { usuarioLogado, participaDoProjeto } from "../permissoes";

const router = Router();

// Quantos dias à frente uma demanda conta como "próxima do prazo"
const DIAS_ALERTA_PRAZO = 7;

// Os critérios também vão na resposta, para a tela poder mostrar ao usuário
const CRITERIOS = {
    emAberto: "demanda que ainda não foi concluída nem cancelada (status Aberta, Em andamento ou Em revisão).",
    proximasDoPrazo: `demanda em aberto com prazo de finalização entre hoje e os próximos ${DIAS_ALERTA_PRAZO} dias.`
};

// Formato das linhas que voltam do banco
type Contagem = { nome: string; quantidade: number };
type ProjetoEncontrado = { id: number; nome: string };
type DemandaResumo = {
    id: number;
    titulo: string;
    prioridade: string;
    status: string;
    projeto: string;
    responsavel: string | null;
    prazo: string | null;          // "AAAA-MM-DD" ou null quando não tem prazo
    diasRestantes?: number;        // só nas próximas do prazo (0 = vence hoje)
};
type Binds = Record<string, string | number>;

// Data de hoje no formato AAAA-MM-DD, pelo relógio do computador onde a API roda.
// Usamos a data do Node, e não o SYSDATE do Oracle, porque o Oracle no Docker
// usa o horário UTC: depois das 21h no Brasil, para ele já seria "amanhã".
function hojeISO(): string {
    const agora = new Date();
    const mes = String(agora.getMonth() + 1).padStart(2, "0");
    const dia = String(agora.getDate()).padStart(2, "0");
    return `${agora.getFullYear()}-${mes}-${dia}`;
}

// Conta as demandas agrupando por uma coluna da view (status, prioridade ou tipo).
// "coluna" vem só do nosso próprio código, nunca do usuário, então pode ir no texto do SQL.
function contarPor(coluna: "status" | "prioridade" | "tipo", filtro: string, binds: Binds): Promise<Contagem[]> {
    return executar<Contagem>(
        `SELECT ${coluna} AS "nome", COUNT(*) AS "quantidade"
           FROM vw_demanda
          WHERE 1 = 1 ${filtro}
          GROUP BY ${coluna}`,
        binds
    );
}

// Transforma [{nome: "Aberta", quantidade: 3}, ...] em {"Aberta": 3, "Em andamento": 0, ...},
// na ordem do escopo e com 0 nos valores que não têm nenhuma demanda.
function paraObjeto(linhas: Contagem[], ordem: string[]): Record<string, number> {
    const resultado: Record<string, number> = {};
    for (const valor of ordem) {
        const linha = linhas.find((item) => item.nome === valor);
        resultado[valor] = linha ? Number(linha.quantidade) : 0;
    }
    return resultado;
}

// GET /dashboard: indicadores do item 2.4 do Documento de Visão
// A rota é async porque espera as respostas do banco. Por isso cada resposta é
// "res.status(...).json(...)" seguido de "return;": os tipos do Express 5 não
// aceitam "return res.json(...)" dentro de rota async.
router.get("/dashboard", async (req: Request, res: Response): Promise<void> => {
    // Quem está logado (permissoes.ts). Sem login, não mostra nenhum número.
    let usuario;
    try {
        usuario = await usuarioLogado(req);
    } catch (erro) {
        console.error("Erro ao buscar usuário logado:", erro);
        res.status(500).json({ message: "Não foi possível verificar o usuário: o banco de dados não respondeu" });
        return;
    }
    if (!usuario) {
        res.status(401).json({ message: "Faça login para ver o dashboard" });
        return;
    }

    // VALIDAÇÃO do parâmetro opcional "projeto"
    const projetoTexto = req.query.projeto;
    let filtro = "";          // pedaço extra do WHERE quando há projeto
    let binds: Binds = {};    // valores que vão no lugar dos :nomes do SQL
    let projeto: ProjetoEncontrado | null = null;

    if (projetoTexto !== undefined) {
        if (typeof projetoTexto !== "string" || !/^\d+$/.test(projetoTexto) || Number(projetoTexto) === 0) {
            res.status(400).json({
                message: "O parâmetro projeto deve ser o número do projeto. Exemplo: /dashboard?projeto=1"
            });
            return;
        }
    }

    try {
        // Confere se o projeto existe antes de calcular
        if (projetoTexto !== undefined) {
            const encontrados = await executar<ProjetoEncontrado>(
                `SELECT id_projeto AS "id", nome AS "nome"
                   FROM projeto
                  WHERE id_projeto = :projeto`,
                { projeto: Number(projetoTexto) }
            );
            if (encontrados.length === 0) {
                res.status(404).json({ message: `Projeto ${projetoTexto} não encontrado` });
                return;
            }
            projeto = encontrados[0];
            if (!(await participaDoProjeto(usuario, projeto.id))) {
                res.status(403).json({ message: "Você não participa deste projeto" });
                return;
            }
            filtro = "AND id_projeto = :projeto";
            binds = { projeto: projeto.id };
        }

        // Líder e Membro: só os projetos em que participam e as demandas atribuídas a eles
        // (a mesma regra da listagem de demandas)
        if (usuario.perfil !== "Administrador") {
            filtro += ` AND (id_projeto IN (SELECT id_projeto FROM participacao WHERE id_usuario = :fUsuario)
                             OR id_responsavel = :fUsuario)`;
            binds.fUsuario = usuario.id;
        }

        // Quantidades por status, prioridade e tipo
        const porStatus = paraObjeto(await contarPor("status", filtro, binds), STATUS);
        const porPrioridade = paraObjeto(await contarPor("prioridade", filtro, binds), PRIORIDADES);
        const porTipo = paraObjeto(await contarPor("tipo", filtro, binds), TIPOS);

        // Total = soma das quantidades por status (toda demanda tem exatamente um status)
        const total = Object.values(porStatus).reduce((soma, qtd) => soma + qtd, 0);

        // Críticas em aberto: prioridade Crítica e status diferente de Concluída e Cancelada
        const criticasEmAberto = await executar<DemandaResumo>(
            `SELECT id_demanda AS "id", titulo AS "titulo", prioridade AS "prioridade",
                    status AS "status", projeto AS "projeto", responsavel AS "responsavel",
                    TO_CHAR(prazo, 'YYYY-MM-DD') AS "prazo"
               FROM vw_demanda
              WHERE prioridade = 'Crítica'
                AND status NOT IN ('Concluída', 'Cancelada')
                ${filtro}
              ORDER BY prazo NULLS LAST, id_demanda`,
            binds
        );

        // Próximas do prazo: em aberto e com prazo entre hoje e hoje + DIAS_ALERTA_PRAZO
        const proximasDoPrazo = await executar<DemandaResumo>(
            `SELECT id_demanda AS "id", titulo AS "titulo", prioridade AS "prioridade",
                    status AS "status", projeto AS "projeto", responsavel AS "responsavel",
                    TO_CHAR(prazo, 'YYYY-MM-DD') AS "prazo",
                    TRUNC(prazo) - TO_DATE(:hoje, 'YYYY-MM-DD') AS "diasRestantes"
               FROM vw_demanda
              WHERE status NOT IN ('Concluída', 'Cancelada')
                AND TRUNC(prazo) BETWEEN TO_DATE(:hoje, 'YYYY-MM-DD')
                                     AND TO_DATE(:hoje, 'YYYY-MM-DD') + :dias
                ${filtro}
              ORDER BY prazo, id_demanda`,
            { ...binds, hoje: hojeISO(), dias: DIAS_ALERTA_PRAZO }
        );

        res.status(200).json({
            projeto,              // null = todos os projetos
            criterios: CRITERIOS,
            total,
            porStatus,
            porPrioridade,
            porTipo,
            criticasEmAberto,
            proximasDoPrazo
        });
    } catch (erro) {
        console.error("Erro no GET /dashboard:", erro);
        res.status(500).json({
            message: "Não foi possível carregar o dashboard: o banco de dados não respondeu"
        });
    }
});

export default router;
