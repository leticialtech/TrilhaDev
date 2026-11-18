// Histórico de alterações das demandas - PI-II-TIME12
// Reunião 5 - Escopo para a banca (item 2.2.7 do Documento de Visão)
// Autora: Beatriz Borelli Valadares (Aluna 3) - RA 26001106
//
// O que este arquivo faz:
// Guarda uma linha na tabela HISTORICO a cada alteração importante de uma demanda:
// status, responsável, prioridade, prazo e cancelamento, sempre com quem alterou e
// a data e hora do banco (SYSTIMESTAMP). O histórico nunca é apagado nem alterado.
//
// É usado por:
// - rotas/historicoDemanda.ts: mudança de status e cancelamento;
// - rotas/edicaoDemanda.ts: mudança de responsável, prioridade e prazo.
//
// valor_anterior e valor_novo guardam o TEXTO da época ("Aberta", "Julia Santos",
// "20/11/2026"), igual aos dados de teste do script do banco. Assim o histórico não
// muda se, depois, o nome de alguém mudar.

import oracledb from "oracledb";

// Os mesmos valores aceitos pelo CHECK da coluna tipo_alteracao (banco/script_oracle_time12.sql)
export type TipoAlteracao = "CRIACAO" | "EDICAO" | "STATUS" | "RESPONSAVEL" | "PRIORIDADE" | "PRAZO" | "CANCELAMENTO";

// Grava uma linha no histórico.
// Recebe a conexão da transação de quem chama: se gravar o histórico falhar,
// a alteração da demanda também é desfeita (ROLLBACK), e vice-versa.
export async function registrarHistorico(
    conexao: oracledb.Connection,
    idDemanda: number,
    idUsuario: number,
    tipo: TipoAlteracao,
    valorAnterior: string | null,
    valorNovo: string | null
): Promise<void> {
    await conexao.execute(
        `INSERT INTO historico (tipo_alteracao, valor_anterior, valor_novo, id_demanda, id_usuario, data_hora)
         VALUES (:tipo, :anterior, :novo, :idDemanda, :idUsuario, SYSTIMESTAMP)`,
        { tipo, anterior: valorAnterior, novo: valorNovo, idDemanda, idUsuario }
    );
}

// "2026-11-20" -> "20/11/2026" (formato usado no histórico); null continua null (sem prazo)
export function dataParaHistorico(data: string | null): string | null {
    if (!data) {
        return null;
    }
    const [ano, mes, dia] = data.slice(0, 10).split("-");
    return `${dia}/${mes}/${ano}`;
}