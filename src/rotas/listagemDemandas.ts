// Rotas da tela de Listagem de Demandas - PI-II-TIME12
// Reunião 4 - API com Express e TypeScript | Reunião 5 - dados lidos do banco Oracle
// Autora: Beatriz Borelli Valadares (Aluna 3) - RA 26001106
//
// O que este arquivo faz:
// - GET /demandas: lista as demandas (view VW_DEMANDA do Oracle) com
//     filtros (query string): status, prioridade, tipo, responsavel (id), projeto (id)
//     busca textual:          busca (procura no título e na descrição, sem diferenciar
//                             maiúscula/minúscula nem acento)
//     ordenação:              ordenar = prioridade | criacao | prazo | status
//   Exemplo: GET /demandas?tipo=Defeito&prioridade=Crítica&busca=login&ordenar=prazo
//
// Regras:
// - permissões (item 2.1): o Administrador vê todas as demandas. O Líder de Projeto e o
//   Membro da Equipe veem só as dos projetos em que participam (tabela PARTICIPACAO)
//   e as que estão atribuídas a eles. Quem está logado vem do cabeçalho "usuario-id";
// - listagem (item 2.2.9): devolve título, tipo, prioridade, status, projeto, responsável,
//   data de criação e prazo de cada demanda;
// - filtros, busca e ordenação (item 2.3): os valores aceitos são os do escopo (src/tipos.ts);
//   qualquer outro valor é recusado com erro 400, mesmo que a tela já tenha validado;
// - sem ordenação escolhida, a lista vem por prioridade (Crítica primeiro);
// - segurança: os valores digitados vão em binds (:nome), nunca colados no SQL, e o
//   ORDER BY só aceita as 4 opções da lista ORDENACOES (evita SQL injection).
//
// Respostas:
//   200 - lista de demandas (pode ser vazia)
//   400 - algum parâmetro inválido (mensagem explica qual)
//   401 - ninguém logado (a tela volta para o login)
//   500 - o banco de dados não respondeu

import { Router, Request, Response } from "express";
import { executar, dataHoraBrasilia } from "../banco/conexao";
import { TIPOS, PRIORIDADES, STATUS } from "../tipos";
import { usuarioLogado } from "../permissoes";

const router = Router(); // agrupa as rotas deste arquivo (igual ao rotas/login.ts)

const BUSCA_MAX = 100; // mesmo limite do campo de busca na tela

// Ordenações aceitas. O texto do ORDER BY vem daqui (lista fechada), nunca do usuário.
// id_prioridade e id_status já seguem a ordem do escopo (Crítica -> Baixa, Aberta -> Cancelada).
const ORDENACOES: Record<string, string> = {
    prioridade: "id_prioridade ASC, data_criacao DESC",
    criacao: "data_criacao DESC",
    prazo: "prazo ASC NULLS LAST, id_prioridade ASC",
    status: "id_status ASC, id_prioridade ASC"
};

// Colunas da view com os nomes que o front espera (apelido entre aspas = minúsculo).
// As datas saem como texto: "AAAA-MM-DD" (prazo) e "AAAA-MM-DDTHH:MI:SS" (criação/atualização).
// O perfil do responsável vem das tabelas USUARIO e PERFIL (null quando não tem responsável),
// com o mesmo nome usado na rota de detalhes ("responsavelPerfil"), para a cor do avatar.
// Datas no horário de Brasília (dataHoraBrasilia, em banco/conexao.ts) - Letícia
const COLUNAS = `
    id_demanda     AS "id",
    titulo         AS "titulo",
    descricao      AS "descricao",
    tipo           AS "tipo",
    prioridade     AS "prioridade",
    status         AS "status",
    id_projeto     AS "projetoId",
    projeto        AS "projeto",
    id_responsavel AS "responsavelId",
    responsavel    AS "responsavel",
    ${dataHoraBrasilia("data_criacao")}     AS "dataCriacao",
    ${dataHoraBrasilia("data_atualizacao")} AS "dataAtualizacao",
    TO_CHAR(prazo, 'YYYY-MM-DD')                         AS "prazo",
    (SELECT p.nome
       FROM usuario u
       JOIN perfil p ON p.id_perfil = u.id_perfil
      WHERE u.id_usuario = vw_demanda.id_responsavel)    AS "responsavelPerfil"`;

// Formato de cada demanda devolvida
type DemandaLinha = {
    id: number;
    titulo: string;
    descricao: string;
    tipo: string;
    prioridade: string;
    status: string;
    projetoId: number;
    projeto: string;
    responsavelId: number | null;
    responsavel: string | null;
    responsavelPerfil: string | null; // perfil do responsável, para a cor do avatar
    dataCriacao: string;
    dataAtualizacao: string;
    prazo: string | null;
};
type Binds = Record<string, string | number>;

// Lê um parâmetro da URL como texto sem espaços nas pontas ("" se não veio)
function texto(valor: unknown): string {
    return typeof valor === "string" ? valor.trim() : "";
}

// Tira acentos e deixa em maiúsculo, para a busca não errar por causa disso
function normalizar(valor: string): string {
    return valor.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
}

// GET /demandas
// A rota é async porque espera o banco. Por isso cada resposta é "res.status(...).json(...)"
// seguido de "return;" (os tipos do Express 5 não aceitam "return res.json(...)" em rota async).
router.get("/demandas", async (req: Request, res: Response): Promise<void> => {
    // Descobre quem está logado (função da Sabrina em permissoes.ts)
    let usuario;
    try {
        usuario = await usuarioLogado(req);
    } catch (erro) {
        console.error("Erro ao buscar usuário logado:", erro);
        res.status(500).json({ message: "Não foi possível verificar o usuário: o banco de dados não respondeu" });
        return;
    }
    if (!usuario) {
        res.status(401).json({ message: "Faça login para ver as demandas" });
        return;
    }

    // Lê os parâmetros da URL. Ex.: /demandas?status=Aberta&busca=login
    // vira status = "Aberta" e busca = "login". O que não veio fica "".
    const status = texto(req.query.status);
    const prioridade = texto(req.query.prioridade);
    const tipo = texto(req.query.tipo);
    const responsavel = texto(req.query.responsavel);
    const projeto = texto(req.query.projeto);
    const busca = texto(req.query.busca);
    const ordenar = texto(req.query.ordenar) || "prioridade"; // sem ordenação escolhida: por prioridade

    // VALIDAÇÕES: o servidor não confia só no JavaScript da tela, porque alguém pode
    // chamar a API direto (pelo Postman, por exemplo). Valor fora da lista = erro 400.
    if (status !== "" && !(STATUS as string[]).includes(status)) {
        res.status(400).json({ message: "Status inválido" });
        return;
    }
    if (prioridade !== "" && !(PRIORIDADES as string[]).includes(prioridade)) {
        res.status(400).json({ message: "Prioridade inválida" });
        return;
    }
    if (tipo !== "" && !(TIPOS as string[]).includes(tipo)) {
        res.status(400).json({ message: "Tipo de demanda inválido" });
        return;
    }
    if (responsavel !== "" && !/^\d+$/.test(responsavel)) {
        res.status(400).json({ message: "Responsável inválido" });
        return;
    }
    if (projeto !== "" && !/^\d+$/.test(projeto)) {
        res.status(400).json({ message: "Projeto inválido" });
        return;
    }
    if (busca.length > BUSCA_MAX) {
        res.status(400).json({ message: `A busca deve ter no máximo ${BUSCA_MAX} caracteres` });
        return;
    }
    if (!(ordenar in ORDENACOES)) {
        res.status(400).json({ message: "Ordenação inválida. Use: prioridade, criacao, prazo ou status" });
        return;
    }

    // Monta o WHERE aos poucos. Os valores vão em binds (:nome), nunca colados no SQL.
    // O "1 = 1" é sempre verdade: serve só para o WHERE nunca ficar vazio quando
    // não tem nenhum filtro. Cada filtro escolhido entra depois com "AND".
    const condicoes: string[] = ["1 = 1"];
    const binds: Binds = {};

    // Permissão (escopo, item 2.1): o Administrador vê todas as demandas.
    // Líder e Membro veem só as dos projetos em que participam (tabela PARTICIPACAO)
    // e as que estão atribuídas a eles.
    if (usuario.perfil !== "Administrador") {
        condicoes.push(`(id_projeto IN (SELECT id_projeto FROM participacao WHERE id_usuario = :fUsuario)
                         OR id_responsavel = :fUsuario)`);
        binds.fUsuario = usuario.id;
    }

    if (status !== "") {
        condicoes.push("status = :fStatus");
        binds.fStatus = status;
    }
    if (prioridade !== "") {
        condicoes.push("prioridade = :fPrioridade");
        binds.fPrioridade = prioridade;
    }
    if (tipo !== "") {
        condicoes.push("tipo = :fTipo");
        binds.fTipo = tipo;
    }
    if (responsavel !== "") {
        condicoes.push("id_responsavel = :fResponsavel");
        binds.fResponsavel = Number(responsavel);
    }
    if (projeto !== "") {
        condicoes.push("id_projeto = :fProjeto");
        binds.fProjeto = Number(projeto);
    }
    if (busca !== "") {
        // Busca no título OU na descrição. CONVERT(..., 'US7ASCII') tira os acentos da coluna,
        // UPPER ignora maiúscula/minúscula. O \ protege % e _ digitados pelo usuário.
        condicoes.push(`(UPPER(CONVERT(titulo, 'US7ASCII')) LIKE :fBusca ESCAPE '\\'
                      OR UPPER(CONVERT(descricao, 'US7ASCII')) LIKE :fBusca ESCAPE '\\')`);
        binds.fBusca = "%" + normalizar(busca).replace(/[\\%_]/g, "\\$&") + "%";
    }

    // Junta tudo e consulta a view. Exemplo de WHERE montado:
    //   1 = 1 AND status = :fStatus AND prioridade = :fPrioridade
    try {
        const lista = await executar<DemandaLinha>(
            `SELECT ${COLUNAS}
               FROM vw_demanda
              WHERE ${condicoes.join(" AND ")}
              ORDER BY ${ORDENACOES[ordenar]}`,
            binds
        );
        res.status(200).json(lista);
    } catch (erro) {
        console.error("Erro no GET /demandas:", erro);
        res.status(500).json({
            message: "Não foi possível carregar as demandas: o banco de dados não respondeu"
        });
    }
});

// Exporta as rotas deste arquivo; elas são registradas no src/index.ts
export default router;