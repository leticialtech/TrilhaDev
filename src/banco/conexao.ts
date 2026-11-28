// Conexão com o banco Oracle - PI-II-TIME12
// Autora: Letícia Leme Medeiros RA 26001789
//
// Todas as rotas falam com o banco por este arquivo. Ninguém precisa abrir
// conexão "na mão": é só importar executar() ou transacao().
//
// Os dados de acesso (usuário, senha, endereço do banco) ficam no arquivo .env,
// que NÃO vai para o GitHub. Veja o .env.exemplo.
//
// Exemplo de uso numa rota:
//
//   import { executar } from "../banco/conexao";
//
//   router.get("/demandas", async (req: Request, res: Response) => {
//       const lista = await executar(
//           `SELECT id_demanda AS "id", titulo AS "titulo", status AS "status"
//              FROM vw_demanda
//             ORDER BY id_prioridade`
//       );
//       return res.status(200).json(lista);
//   });
//
// Atenção: o Oracle devolve o nome das colunas em MAIÚSCULO (ID_DEMANDA).
// Para receber em minúsculo, como o front espera, use apelido entre aspas
// duplas no SELECT: id_demanda AS "id".

import oracledb from "oracledb";

// Cada linha do resultado vem como objeto ({ id: 1, titulo: "..." }),
// e não como lista de valores soltos.
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

// Configuração do pool, com os campos da wallet (só usados no banco da Oracle Cloud).
type ConfigPool = oracledb.PoolAttributes & {
    configDir?: string;
    walletLocation?: string;
    walletPassword?: string;
};

// O pool é um "estoque" de conexões abertas que as rotas pegam emprestado.
// É criado uma vez só, na primeira consulta.
let poolPronto: Promise<oracledb.Pool> | undefined;

function lerVariavel(nome: string): string {
    const valor = process.env[nome];
    if (!valor) {
        throw new Error(`Falta a variável ${nome} no arquivo .env (copie o .env.exemplo e preencha)`);
    }
    return valor;
}

async function criarPool(): Promise<oracledb.Pool> {
    const config: ConfigPool = {
        user: lerVariavel("DB_USUARIO"),
        password: lerVariavel("DB_SENHA"),
        connectString: lerVariavel("DB_CONEXAO"),
        poolMin: 0,     // fecha as conexões paradas
        poolMax: 4,     // 5 pessoas x 4 = 20, abaixo do limite de 30 do Always Free
    };

    // Banco na Oracle Cloud: a wallet é a pasta que o painel da Oracle deixa baixar.
    const pastaWallet = process.env.DB_WALLET;
    if (pastaWallet) {
        config.configDir = pastaWallet;
        config.walletLocation = pastaWallet;
        config.walletPassword = lerVariavel("DB_WALLET_SENHA");
    }

    return oracledb.createPool(config);
}

function obterPool(): Promise<oracledb.Pool> {
    if (!poolPronto) {
        poolPronto = criarPool().catch((erro: unknown) => {
            poolPronto = undefined; // deixa tentar de novo na próxima consulta
            throw erro;
        });
    }
    return poolPronto;
}

// Roda um comando SQL e devolve as linhas.
// Use binds (:nome) para os valores que vêm do usuário. Nunca monte o SQL
// juntando texto, porque isso abre brecha para SQL injection.
//   executar("SELECT * FROM vw_demanda WHERE id_status = :status", { status: 1 })
// Em INSERT/UPDATE/DELETE de um comando só, passe autoCommit = true.
export async function executar<T = Record<string, unknown>>(
    sql: string,
    binds: oracledb.BindParameters = {},
    autoCommit = false
): Promise<T[]> {
    const pool = await obterPool();
    const conexao = await pool.getConnection();
    try {
        const resultado = await conexao.execute<T>(sql, binds, { autoCommit });
        return resultado.rows ?? [];
    } finally {
        await conexao.close(); // devolve a conexão para o pool
    }
}

// Roda vários comandos que precisam dar certo juntos, como mudar o status
// e gravar o histórico. Se um falhar, nenhum fica salvo (ROLLBACK).
//   await transacao(async (conexao) => {
//       await conexao.execute("UPDATE demanda SET id_status = :s, data_atualizacao = SYSTIMESTAMP WHERE id_demanda = :id", { s: 2, id: 7 });
//       await conexao.execute("INSERT INTO historico (tipo_alteracao, valor_anterior, valor_novo, id_demanda, id_usuario) VALUES ('STATUS', :ant, :novo, :id, :u)", { ant: "Aberta", novo: "Em andamento", id: 7, u: 4 });
//   });
export async function transacao<R>(
    trabalho: (conexao: oracledb.Connection) => Promise<R>
): Promise<R> {
    const pool = await obterPool();
    const conexao = await pool.getConnection();
    try {
        const resultado = await trabalho(conexao);
        await conexao.commit();
        return resultado;
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        await conexao.close();
    }
}

// Fecha o pool. Só é preciso em scripts que terminam, como o testarConexao.
export async function encerrarBanco(): Promise<void> {
    if (!poolPronto) {
        return;
    }
    try {
        const pool = await poolPronto;
        await pool.close(5);
    } catch {
        // o pool nem chegou a abrir: não há nada para fechar
    } finally {
        poolPronto = undefined;
    }
}

// Empresta uma conexão do pool, para quem precisa usar conexao.execute() direto
// (é o que o login e as permissões usam, pelo src/db.ts).
// Quem pegar a conexão precisa devolver no final com: await conexao.close();
export async function obterConexao(): Promise<oracledb.Connection> {
    const pool = await obterPool();
    return pool.getConnection();
}

// Data e hora no horário de Brasília, como texto "AAAA-MM-DDTHH:MI:SS" (mesma regra do issue #92).
// O SYSTIMESTAMP grava no fuso de onde o Oracle roda (no Docker, UTC: 3 horas a mais).
// Esta conversão funciona com o Oracle no Docker e no Windows. Uso: ${dataHoraBrasilia("h.data_hora")}
export function dataHoraBrasilia(coluna: string): string {
    return `TO_CHAR(FROM_TZ(${coluna}, TO_CHAR(SYSTIMESTAMP, 'TZH:TZM')) AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI:SS')`;
}
