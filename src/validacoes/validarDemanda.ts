// Validação dos dados de uma demanda - PI-II-TIME12
// Autora: Luísa Moraes Miguel (Aluna 4) - RA 26000274
//
// O que este arquivo faz:
// Concentra as validações feitas NO SERVIDOR para os dados de uma demanda, para
// serem usadas tanto no cadastro (POST /demandas) quanto na edição (PUT /demandas/:id).
// As validações em JavaScript das telas não substituem estas: a API rejeita dados
// inválidos mesmo que a requisição não venha das telas do sistema.
// Salvar em src/validacoes/validarDemanda.ts.

import { usuarios, projetos } from "../dados/dadosTeste";
import { TIPOS, PRIORIDADES, TipoDemanda, Prioridade } from "../tipos";
import * as https from "https";

// Tamanhos máximos (os mesmos do maxlength usado nos formulários)
const TITULO_MAX = 120;
const DESCRICAO_MAX = 1000;

// Dados já conferidos e limpos, prontos para gravar
export interface DadosDemanda {
    titulo: string;
    descricao: string;
    tipo: TipoDemanda;
    prioridade: Prioridade;
    projetoId: number;
    responsavelId: number | null;
    prazo: string | null;
}

// O resultado é OU um erro (mensagem para devolver com status 400) OU os dados válidos
export type ResultadoValidacao = { erro: string } | { dados: DadosDemanda };

// Consulta os feriados nacionais do ano informado na BrasilAPI
function consultarFeriadoNacional(prazo: string): Promise<{ date: string; name: string } | null> {
    return new Promise((resolve, reject) => {
        const ano = prazo.slice(0, 4);
        const url = `https://brasilapi.com.br/api/feriados/v1/${ano}`;

        const requisicao = https.get(url, (resposta) => {
            let corpoResposta = "";

            resposta.setEncoding("utf8");

            resposta.on("data", (parte: string) => {
                corpoResposta += parte;
            });

            resposta.on("end", () => {
                if (resposta.statusCode !== 200) {
                    return reject(new Error("Não foi possível consultar os feriados nacionais"));
                }

                try {
                    const feriados = JSON.parse(corpoResposta) as { date: string; name: string }[];

                    if (!Array.isArray(feriados)) {
                        return reject(new Error("Resposta inválida da API de feriados"));
                    }

                    const feriado = feriados.find((item) => item.date === prazo);
                    resolve(feriado || null);
                } catch {
                    reject(new Error("Não foi possível interpretar a resposta da API de feriados"));
                }
            });
        });

        // Evita que a requisição fique aguardando indefinidamente
        requisicao.setTimeout(8000, () => {
            requisicao.destroy(new Error("Tempo esgotado ao consultar os feriados"));
        });

        requisicao.on("error", reject);
    });
}

// Confere o corpo recebido; devolve a primeira mensagem de erro encontrada ou os dados válidos
export async function validarDemanda(corpo: any): Promise<ResultadoValidacao> {
    const { titulo, descricao, tipo, prioridade, projetoId, responsavelId, prazo } = corpo || {};

    // Título: obrigatório (texto não vazio) e com tamanho máximo
    if (typeof titulo !== "string" || titulo.trim().length === 0) {
        return { erro: "O título é obrigatório" };
    }
    if (titulo.trim().length > TITULO_MAX) {
        return { erro: `O título pode ter no máximo ${TITULO_MAX} caracteres` };
    }

    // Descrição: obrigatória e com tamanho máximo
    if (typeof descricao !== "string" || descricao.trim().length === 0) {
        return { erro: "A descrição é obrigatória" };
    }
    if (descricao.trim().length > DESCRICAO_MAX) {
        return { erro: `A descrição pode ter no máximo ${DESCRICAO_MAX} caracteres` };
    }

    // Tipo: obrigatório e só um dos valores permitidos (Tarefa, Defeito, Melhoria, Documentação)
    if (!tipo) {
        return { erro: "O tipo é obrigatório" };
    }
    if (!TIPOS.includes(tipo)) {
        return { erro: "Tipo inválido. Use: " + TIPOS.join(", ") };
    }

    // Prioridade: obrigatória e só uma das permitidas (Crítica, Alta, Média, Baixa)
    if (!prioridade) {
        return { erro: "A prioridade é obrigatória" };
    }
    if (!PRIORIDADES.includes(prioridade)) {
        return { erro: "Prioridade inválida. Use: " + PRIORIDADES.join(", ") };
    }

    // Projeto: obrigatório e precisa existir
    if (projetoId === undefined || projetoId === null || projetoId === "") {
        return { erro: "O projeto é obrigatório" };
    }
    const projeto = projetos.find((item) => item.id === Number(projetoId));
    if (!projeto) {
        return { erro: "O projeto informado não existe" };
    }

    // Responsável: opcional; se informado, o usuário precisa existir
    let idResponsavel: number | null = null;
    if (responsavelId !== undefined && responsavelId !== null && responsavelId !== "") {
        const responsavel = usuarios.find((item) => item.id === Number(responsavelId));
        if (!responsavel) {
            return { erro: "O responsável informado não existe" };
        }
        idResponsavel = responsavel.id;
    }

    // Prazo: opcional; se informado, precisa estar no formato AAAA-MM-DD e ser uma data real
    let prazoFinal: string | null = null;
    if (prazo !== undefined && prazo !== null && prazo !== "") {
        const formatoOk = typeof prazo === "string" && /^\d{4}-\d{2}-\d{2}$/.test(prazo);
        const data = formatoOk ? new Date(prazo) : null;

        // Compara de volta para recusar datas impossíveis (ex.: 2026-02-30)
        if (!data || isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== prazo) {
            return { erro: "Prazo inválido. Use o formato AAAA-MM-DD com uma data real" };
        }

        // Não permite prazo anterior à data atual
        const agora = new Date();
        const hoje = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;

        if (prazo < hoje) {
            return { erro: "O prazo não pode ser uma data no passado" };
        }

        // Consulta a BrasilAPI para verificar se o prazo é um feriado nacional
        const feriado = await consultarFeriadoNacional(prazo);

        if (feriado) {
            return { erro: `O prazo não pode ser um feriado nacional: ${feriado.name}` };
        }

        prazoFinal = prazo;
    }

    return {
        dados: {
            titulo: titulo.trim(),
            descricao: descricao.trim(),
            tipo: tipo as TipoDemanda,
            prioridade: prioridade as Prioridade,
            projetoId: projeto.id,
            responsavelId: idResponsavel,
            prazo: prazoFinal
        }
    };
}