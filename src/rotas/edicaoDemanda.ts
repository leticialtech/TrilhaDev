// Rota de Edição de Demanda - PI-II-TIME12
// Reunião 5 - Autora: Luísa Moraes Miguel (Aluna 4) - RA 26000274
//
// O que este arquivo faz:
// PUT /demandas/:id: edita os dados de uma demanda existente (título, descrição, tipo,
// projeto, prioridade, responsável e prazo) e atualiza sozinho a data da última atualização
// (itens 2.2.5 e 2.2.8 do Documento de Visão). Não tem rota de exclusão (DELETE).
// Salvar em src/rotas/edicaoDemanda.ts e registrar no src/index.ts.
//
// FICAM PARA AS OUTRAS FUNCIONALIDADES DA REUNIÃO 5 (cards próprios no GitHub Projects):
// - alterar o STATUS (ciclo de vida) e cancelar: este PUT mantém o status como está;
// - registrar o histórico de alterações (quem mudou responsável, prioridade e prazo);
// - controle de permissões por perfil (cabeçalho usuario-id).
// Quando existirem, devem ser chamadas nos pontos marcados com "GANCHO" abaixo.

import { Router, Request, Response } from "express";
import { demandas } from "../dados/dadosTeste";
import { validarDemanda } from "../validacoes/validarDemanda";

const router = Router();

// PUT /demandas/:id: atualiza os dados de uma demanda
router.put("/demandas/:id", async (req: Request, res: Response) => {
    const id = Number(req.params.id);

    // 404 quando a demanda não existe
    const demanda = demandas.find((item) => item.id === id);
    if (!demanda) {
        return res.status(404).json({ message: "Demanda não encontrada" });
    }

    // Mesmas validações do cadastro, feitas no servidor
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

    // GANCHO: aqui entra a checagem de permissão por perfil (usuario-id)
    // GANCHO: aqui entra o registro no histórico (comparar demanda x resultado.dados)

    // Aplica as alterações. O status NÃO muda aqui e a data de criação é preservada.
    demanda.titulo = resultado.dados.titulo;
    demanda.descricao = resultado.dados.descricao;
    demanda.tipo = resultado.dados.tipo;
    demanda.prioridade = resultado.dados.prioridade;
    demanda.projetoId = resultado.dados.projetoId;
    demanda.responsavelId = resultado.dados.responsavelId;
    demanda.prazo = resultado.dados.prazo;
    // A data da última atualização é sempre definida pelo servidor
    demanda.dataAtualizacao = new Date().toISOString();

    return res.status(200).json(demanda);
});

export default router;