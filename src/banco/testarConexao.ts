// Teste rápido da conexão com o banco - PI-II-TIME12
// Autora: Letícia Leme Medeiros (Aluna 2) - RA 26001789
//
// Rode com:  npm run testar-banco
// Se aparecer a tabela com as demandas por status, o seu .env está certo.

import { executar, encerrarBanco } from "./conexao";

type LinhaStatus = { status: string; quantidade: number };

async function testar(): Promise<void> {
    try {
        const linhas = await executar<LinhaStatus>(
            `SELECT s.nome AS "status", COUNT(d.id_demanda) AS "quantidade"
               FROM status_demanda s
               LEFT JOIN demanda d ON d.id_status = s.id_status
              GROUP BY s.id_status, s.nome
              ORDER BY s.id_status`
        );
        console.log("Conectou no banco. Demandas por status:");
        console.table(linhas);
    } catch (erro) {
        const mensagem = erro instanceof Error ? erro.message : String(erro);
        console.error("Não conseguiu conectar no banco:");
        console.error(mensagem);
        if (mensagem.includes("ORA-00942")) {
            console.error("Dica: a conexão funcionou, mas as tabelas não existem. Confira se o DB_USUARIO é TIME12 e se o banco/script_oracle_time12.sql já foi rodado.");
        } else if (mensagem.includes("ORA-01017")) {
            console.error("Dica: usuário ou senha errados. Confira DB_USUARIO e DB_SENHA no .env.");
        } else if (/NJS-5\d\d|ORA-125\d\d|timed out|ECONNREFUSED/i.test(mensagem)) {
            console.error("Dica: o banco não respondeu. Veja se ele está ligado no painel da Oracle Cloud (desliga sozinho após 7 dias sem uso),");
            console.error("se o DB_CONEXAO está certo e se a rede não bloqueia a porta 1522 (teste com o 4G do celular).");
        } else if (/wallet|pem|ORA-28759|ORA-29024/i.test(mensagem)) {
            console.error("Dica: problema com a wallet. DB_WALLET tem que ser a pasta com o ewallet.pem dentro, e DB_WALLET_SENHA a senha escolhida no download.");
        }
        process.exitCode = 1;
    } finally {
        await encerrarBanco();
    }
}

testar();
