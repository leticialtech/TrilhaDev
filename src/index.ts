//Servidor Basico backend
//Reunião 3 - Configuração do ambiente Node.js
// Reunião 4 - API com Express e TypeScript (estrutura e registro das rotas)
// Reunião 5 - registro das rotas de cadastro, edição e listagem de demandas (antes da rota 404)
//Autor: Sabrina Prates dos Santos 26002779| Letícia Leme Medeiros
// Reunião 5 - registro das rotas de status, cancelamento e histórico (Beatriz Borelli Valadares)
// Respostas sempre em JSON, inclusive nos erros fora das rotas (Letícia Leme Medeiros, 27/11)

//O que este arquivo faz:
//É o primeiro arquivo que roda quando o servidor liga (npm start).
//1. Cria a aplicação Express e ativa a leitura de JSON e o CORS.
//2. Registra as rotas de cada integrante, que ficam na pasta src/rotas.
//3. Responde 404 em JSON quando a rota não existe.
//4. Responde em JSON também os erros fora das rotas (ex.: corpo com JSON mal escrito).
//5. Liga o servidor na porta 3000.

import express, { Request, Response, NextFunction } from "express";
import cors from "cors"; // Importa o middleware CORS

// Arquivos de rotas (pasta src/rotas)
import rotasLogin from "./rotas/login";
import rotasDashboard from "./rotas/dashboard";
import rotasDetalhesDemanda from "./rotas/detalhesDemanda"; // Nicolas (Aluno 5): detalhes e comentários
import rotasCadastroDemanda from "./rotas/cadastroDemanda";
import rotasEdicaoDemanda from "./rotas/edicaoDemanda";
import rotasListagemDemandas from "./rotas/listagemDemandas";
import rotasHistoricoDemanda from "./rotas/historicoDemanda"; // status, cancelamento e histórico

const app = express(); 

const PORT = 3000;

app.use(cors()); // Habilita o CORS para todas as rotas (antes do JSON, para os erros também terem CORS), o CORS permite que a tela (localhost:5500) acesse a API (localhost:3000) sem bloqueio do navegador
app.use(express.json()); // lê o JSON enviado no corpo da requisição

// Rota inicial: confirma que o servidor está no ar
app.get("/", (req: Request, res: Response) => {
    return res.status(200).json({ message: "Servidor do PI-II-TIME12 funcionando!" });
});

// Rotas de cada integrante
app.use(rotasLogin);
app.use(rotasDashboard);
app.use(rotasDetalhesDemanda); // GET /demandas/:id e GET/POST /demandas/:id/comentarios (antes da edição, que também tem GET /demandas/:id)
app.use(rotasCadastroDemanda);
app.use(rotasEdicaoDemanda);
app.use(rotasListagemDemandas);
app.use(rotasHistoricoDemanda); 


// Rota inexistente: fica depois de todas as rotas e só responde quando nenhuma acima atendeu
app.use((req: Request, res: Response) => {
    return res.status(404).json({ message: "Rota não encontrada" });
});

// Erros fora das rotas: sem isto, o Express responde uma página HTML.
// Os 4 parâmetros (erro, req, res, next) dizem ao Express que esta função trata erros.
app.use((erro: any, req: Request, res: Response, next: NextFunction): void => {
    if (erro && erro.type === "entity.parse.failed") {
        res.status(400).json({ message: "O corpo da requisição não é um JSON válido" });
        return;
    }
    if (erro && erro.type === "entity.too.large") {
        res.status(413).json({ message: "O corpo da requisição é grande demais" });
        return;
    }
    console.error("Erro não tratado:", erro);
    res.status(500).json({ message: "Erro interno do servidor" });
});

// Liga o servidor na porta definida
app.listen(PORT, () => {
    console.log(`Servidor ativo na porta ${PORT}`);
});