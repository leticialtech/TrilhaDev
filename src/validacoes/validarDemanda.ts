// Validação dos dados de uma demanda - PI-II-TIME12
// Autora: Luísa Moraes Miguel (Aluna 4) - RA 26000274
// Reunião 5 - validarCampos() separada da checagem em memória para a edição usar o banco Oracle:
// Letícia Leme Medeiros (Aluna 2) - RA 26001789
//
// O que este arquivo faz:
// Concentra as validações feitas NO SERVIDOR para os dados de uma demanda, para
// serem usadas tanto no cadastro (POST /demandas) quanto na edição (PUT /demandas/:id).
// As validações em JavaScript das telas não substituem estas: a API rejeita dados
// inválidos mesmo que a requisição não venha das telas do sistema.
// Salvar em src/validacoes/validarDemanda.ts.
//
// São duas funções:
// - validarCampos(): confere os campos (obrigatórios, tamanhos, valores permitidos, data).
//   Não procura projeto nem responsável em lugar nenhum: quem chama confere no banco
//   (é o que a edição faz, em rotas/edicaoDemanda.ts);
// - validarDemanda(): validarCampos() + confere projeto e responsável nos dados em
//   memória (dadosTeste). É a usada pelo cadastro enquanto ele não grava no banco.

import { usuarios, projetos } from "../dados/dadosTeste";
import { TIPOS, PRIORIDADES, TipoDemanda, Prioridade } from "../tipos";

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

// Aceita um id como número ou texto (4 ou "4"); recusa 0, -1, 2.5, "abc", true...
function idValido(valor: unknown): boolean {
    return (typeof valor === "number" || typeof valor === "string")
        && /^\d+$/.test(String(valor))
        && Number(valor) > 0;
}

// Confere os campos do corpo recebido; devolve a primeira mensagem de erro encontrada ou os dados válidos.
// O projeto e o responsável só são conferidos como números aqui: se existem, quem chama confere.
export function validarCampos(corpo: any): ResultadoValidacao {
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

    // Projeto: obrigatório e precisa ser o número (id) de um projeto
    if (projetoId === undefined || projetoId === null || projetoId === "") {
        return { erro: "O projeto é obrigatório" };
    }
    if (!idValido(projetoId)) {
        return { erro: "O projeto informado não existe" };
    }

    // Responsável: opcional; se informado, precisa ser o número (id) de um usuário
    let idResponsavel: number | null = null;
    if (responsavelId !== undefined && responsavelId !== null && responsavelId !== "") {
        if (!idValido(responsavelId)) {
            return { erro: "O responsável informado não existe" };
        }
        idResponsavel = Number(responsavelId);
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
        prazoFinal = prazo;
    }

    return {
        dados: {
            titulo: titulo.trim(),
            descricao: descricao.trim(),
            tipo: tipo as TipoDemanda,
            prioridade: prioridade as Prioridade,
            projetoId: Number(projetoId),
            responsavelId: idResponsavel,
            prazo: prazoFinal
        }
    };
}

// Validação usada pelo cadastro (POST /demandas), que ainda guarda as demandas em memória:
// confere os campos e, nas listas do dadosTeste, se o projeto e o responsável existem.
export function validarDemanda(corpo: any): ResultadoValidacao {
    const resultado = validarCampos(corpo);
    if ("erro" in resultado) {
        return resultado;
    }

    const { projetoId, responsavelId } = resultado.dados;
    if (!projetos.find((item) => item.id === projetoId)) {
        return { erro: "O projeto informado não existe" };
    }
    if (responsavelId !== null && !usuarios.find((item) => item.id === responsavelId)) {
        return { erro: "O responsável informado não existe" };
    }

    return resultado;
}
