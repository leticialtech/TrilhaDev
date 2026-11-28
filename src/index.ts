//Servidor Basico backend
//Reunião 3 - Configuração do ambiente Node.js
// Reunião 4 - API com Express e TypeScript (estrutura e registro das rotas)
// Reunião 5 - registro das rotas de cadastro, edição e listagem de demandas (antes da rota 404)
//Autor: Sabrina Prates dos Santos 26002779| Letícia Leme Medeiros
// Reunião 5 - registro das rotas de status, cancelamento e histórico (Beatriz Borelli Valadares)

//O que este arquivo faz:
//É o primeiro arquivo que roda quando o servidor liga (npm start).
//1. Cria a aplicação Express e ativa a leitura de JSON e o CORS.
//2. Registra as rotas de cada integrante, que ficam na pasta src/rotas.
//3. Responde 404 em JSON quando a rota não existe.
//4. Liga o servidor na porta 3000.

import express, {Request, Response } from "express";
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

app.use(express.json()); // lê o JSON enviado no corpo da requisição
app.use(cors()); // Habilita o CORS para todas as rotas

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

// Liga o servidor na porta definida
app.listen(PORT, () => {
    console.log(`Servidor ativo na porta ${PORT}`);
});