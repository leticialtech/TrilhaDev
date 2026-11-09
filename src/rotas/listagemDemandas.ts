// Rotas da tela de Listagem de Demandas - PI-II-TIME12
// Reunião 4 - API com Express e TypeScript 
// Autora: Beatriz Borelli Valadares 26001106
//
// O que este arquivo faz:
// - GET /demandas: lista as demandas (dados de teste em memória) com
//     filtros (query string): status, prioridade, tipo, responsavel (id), projeto (id)
//     busca textual:          busca (procura no título e na descrição)
//     ordenação:              ordenar = prioridade | criacao | prazo | status
//   Exemplo: GET /demandas?tipo=Defeito&prioridade=Crítica&busca=login&ordenar=prazo
// Salvar em src/rotas/listagemDemandas.ts e registrar no src/index.ts.


import { Router, Request, Response } from "express";
import { demandas, projetos, usuarios } from "../dados/dadosTeste";
import { TIPOS, PRIORIDADES, STATUS } from "../tipos";

const router = Router(); // agrupa as rotas deste arquivo (igual ao rotas/login.ts)

const BUSCA_MAX = 100; // mesmo limite do campo de busca na tela
const ORDENACOES = ["prioridade", "criacao", "prazo", "status"];

// Lê um parâmetro da URL como texto sem espaços nas pontas ("" se não veio)
function texto(valor: unknown): string {
    return typeof valor === "string" ? valor.trim() : "";
}

// Deixa o texto minúsculo e sem acento, para a busca não errar por causa disso
function normalizar(valor: string): string {
    return valor.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// GET /demandas: devolve a lista já filtrada, buscada e ordenada
router.get("/demandas", (req: Request, res: Response) => {
    const status = texto(req.query.status);
    const prioridade = texto(req.query.prioridade);
    const tipo = texto(req.query.tipo);
    const responsavel = texto(req.query.responsavel);
    const projeto = texto(req.query.projeto);
    const busca = texto(req.query.busca);
    const ordenar = texto(req.query.ordenar) || "prioridade";

    //VALIDAÇÕES (o servidor não confia só no JavaScript da tela)//
    if (status !== "" && !(STATUS as string[]).includes(status)) {
        return res.status(400).json({ message: "Status inválido" });
    }
    if (prioridade !== "" && !(PRIORIDADES as string[]).includes(prioridade)) {
        return res.status(400).json({ message: "Prioridade inválida" });
    }
    if (tipo !== "" && !(TIPOS as string[]).includes(tipo)) {
        return res.status(400).json({ message: "Tipo de demanda inválido" });
    }
    if (responsavel !== "" && !/^\d+$/.test(responsavel)) {
        return res.status(400).json({ message: "Responsável inválido" });
    }
    if (projeto !== "" && !/^\d+$/.test(projeto)) {
        return res.status(400).json({ message: "Projeto inválido" });
    }
    if (busca.length > BUSCA_MAX) {
        return res.status(400).json({ message: `A busca deve ter no máximo ${BUSCA_MAX} caracteres` });
    }
    if (!ORDENACOES.includes(ordenar)) {
        return res.status(400).json({ message: "Ordenação inválida. Use: prioridade, criacao, prazo ou status" });
    }

    // FILTROS: cada filtro só vale se foi informado; a demanda precisa passar em todos
    const termo = normalizar(busca);
    const filtradas = demandas.filter((d) => {
        const passaStatus = status === "" || d.status === status;
        const passaPrioridade = prioridade === "" || d.prioridade === prioridade;
        const passaTipo = tipo === "" || d.tipo === tipo;
        const passaResponsavel = responsavel === "" || d.responsavelId === Number(responsavel);
        const passaProjeto = projeto === "" || d.projetoId === Number(projeto);
        const passaBusca = termo === "" || normalizar(d.titulo + " " + d.descricao).includes(termo);
        return passaStatus && passaPrioridade && passaTipo && passaResponsavel && passaProjeto && passaBusca;
    });

    // ORDENAÇÃO (sort altera a lista, por isso trabalhamos numa cópia)
    const ordenadas = [...filtradas].sort((a, b) => {
        if (ordenar === "criacao") {
            return b.dataCriacao.localeCompare(a.dataCriacao); // mais recentes primeiro
        }
        if (ordenar === "prazo") {
            if (a.prazo === null && b.prazo === null) return 0;
            if (a.prazo === null) return 1; // sem prazo vai para o fim
            if (b.prazo === null) return -1;
            return a.prazo.localeCompare(b.prazo); // prazos mais próximos primeiro
        }
        if (ordenar === "status") {
            return STATUS.indexOf(a.status) - STATUS.indexOf(b.status);
        }
        // padrão: prioridade (Crítica primeiro)
        return PRIORIDADES.indexOf(a.prioridade) - PRIORIDADES.indexOf(b.prioridade);
    });

    // Troca os ids pelos nomes de projeto e responsável, que é o que a tela mostra
    const lista = ordenadas.map((d) => {
        const projetoDaDemanda = projetos.find((p) => p.id === d.projetoId);
        const responsavelDaDemanda = usuarios.find((u) => u.id === d.responsavelId);
        return {
            ...d,
            projeto: projetoDaDemanda ? projetoDaDemanda.nome : "",
            responsavel: responsavelDaDemanda ? responsavelDaDemanda.nome : null
        };
    });

    return res.status(200).json(lista);
});

export default router;