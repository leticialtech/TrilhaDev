// Rotas de Cadastro de Demanda e Projetos - PI-II-TIME12
// Reunião 4 - API com Express e TypeScript | Autora: Luísa Moraes Miguel (Aluna 4) - RA 26000274
//
// O que este arquivo faz:
// - GET /projetos: lista os projetos pré-cadastrados (usado no select da tela de cadastro).
// - POST /demandas: cadastra uma nova demanda, validando os dados no servidor.
// Salvar em src/rotas/cadastroDemanda.ts e registrar no src/index.ts.

import { Router, Request, Response } from "express";
import { projetos, demandas, proximoId } from "../dados/dadosTeste";
import { Demanda } from "../tipos";
import { validarDemanda } from "../validacoes/validarDemanda";

const router = Router(); // agrupa as rotas deste arquivo (igual ao rotas/login.ts)

// GET /projetos: devolve a lista de projetos pré-cadastrados
router.get("/projetos", (req: Request, res: Response) => {
    return res.status(200).json(projetos);
});

// POST /demandas: cria uma demanda nova
router.post("/demandas", async (req: Request, res: Response) => {
    // Valida tudo no servidor (título, descrição, tipo, prioridade, projeto, responsável e prazo)
    let resultado;

    try {
        resultado = await validarDemanda(req.body);
    } catch {
        return res.status(503).json({
            message: "Não foi possível consultar os feriados nacionais. Tente novamente mais tarde."
        });
    }

    if ("erro" in resultado) {
        return res.status(400).json({ message: resultado.erro });
    }

    // Status, data de criação e data de atualização são definidos SEMPRE pelo servidor.
    // Se vierem "status", "dataCriacao" ou "dataAtualizacao" no corpo, são ignorados de propósito.
    const agora = new Date().toISOString();
    const novaDemanda: Demanda = {
        id: proximoId(demandas),
        ...resultado.dados,
        status: "Aberta",
        dataCriacao: agora,
        dataAtualizacao: agora
    };

    demandas.push(novaDemanda);

    return res.status(201).json(novaDemanda);
});

export default router;