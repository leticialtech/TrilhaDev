// Teste das regras de perfis e permissões (src/permissoes.ts) - PI-II-TIME12
// Reunião 5 - o permissoes.ts é da Sabrina; este arquivo só confere se ele funciona
// Autora deste teste: Letícia Leme Medeiros RA 26001789
//
// Rode com:  npm run testar-permissoes
// Precisa do Oracle ligado (Docker) e do .env, porque algumas funções consultam o banco.
// Usa os usuários dos dados de teste do script do banco:
//   1 Carla (Administrador) | 2 Rafael (Líder, projetos 1 e 3)
//   4 Marcos (Membro, projetos 1 e 3) | 6 Julia (Membro, projeto 2)

import { Request } from "express";
import {
    UsuarioLogado, usuarioLogado, podeGerenciar,
    participaDoProjeto, transicaoValida, podeMudarStatus
} from "../permissoes";
import { encerrarBanco } from "../banco/conexao";

let total = 0;
let falhas = 0;

// Compara o resultado com o esperado e escreve OK ou FALHA na tela
function conferir(descricao: string, obtido: unknown, esperado: unknown): void {
    total++;
    const ok = obtido === esperado;
    if (!ok) falhas++;
    console.log(`${ok ? "OK   " : "FALHA"}  ${descricao}  ->  ${String(obtido)} (esperado: ${String(esperado)})`);
}

// Imita uma requisição que chega na API com o cabeçalho "usuario-id"
function requisicaoCom(usuarioId?: string): Request {
    return { header: (nome: string) => (nome.toLowerCase() === "usuario-id" ? usuarioId : undefined) } as unknown as Request;
}

const carla: UsuarioLogado = { id: 1, nome: "Carla Mendes", perfil: "Administrador" };
const rafael: UsuarioLogado = { id: 2, nome: "Rafael Souza", perfil: "Líder de Projeto" };
const marcos: UsuarioLogado = { id: 4, nome: "Marcos Lima", perfil: "Membro da Equipe" };
const julia: UsuarioLogado = { id: 6, nome: "Julia Santos", perfil: "Membro da Equipe" };

async function testar(): Promise<void> {
    console.log("\n1) usuarioLogado: descobre quem está logado pelo cabeçalho usuario-id (consulta o banco)");
    const logado = await usuarioLogado(requisicaoCom("4"));
    conferir("cabeçalho usuario-id = 4 encontra o Marcos", logado?.nome, "Marcos Lima");
    conferir("e o perfil dele é Membro da Equipe", logado?.perfil, "Membro da Equipe");
    conferir("usuario-id = 999 (não existe) devolve undefined", await usuarioLogado(requisicaoCom("999")), undefined);
    conferir("usuario-id = abc devolve undefined", await usuarioLogado(requisicaoCom("abc")), undefined);
    conferir("sem cabeçalho devolve undefined", await usuarioLogado(requisicaoCom()), undefined);

    console.log("\n2) podeGerenciar: quem pode criar, editar, cancelar e ver os usuários");
    conferir("Administrador pode", podeGerenciar("Administrador"), true);
    conferir("Líder de Projeto pode", podeGerenciar("Líder de Projeto"), true);
    conferir("Membro da Equipe não pode", podeGerenciar("Membro da Equipe"), false);

    console.log("\n3) participaDoProjeto: Líder e Membro só veem os projetos em que participam (consulta o banco)");
    conferir("Administrador acessa o projeto 2 sem participar", await participaDoProjeto(carla, 2), true);
    conferir("Rafael participa do projeto 1", await participaDoProjeto(rafael, 1), true);
    conferir("Rafael não participa do projeto 2", await participaDoProjeto(rafael, 2), false);
    conferir("Marcos participa do projeto 3", await participaDoProjeto(marcos, 3), true);
    conferir("Julia não participa do projeto 1", await participaDoProjeto(julia, 1), false);

    console.log("\n4) transicaoValida: ciclo de vida do status (item 2.2.4)");
    conferir("Aberta -> Em andamento é permitido", transicaoValida("Aberta", "Em andamento"), true);
    conferir("Em andamento -> Em revisão é permitido", transicaoValida("Em andamento", "Em revisão"), true);
    conferir("Em revisão -> Concluída é permitido", transicaoValida("Em revisão", "Concluída"), true);
    conferir("Em revisão -> Em andamento (voltar) é permitido", transicaoValida("Em revisão", "Em andamento"), true);
    conferir("Aberta -> Cancelada é permitido", transicaoValida("Aberta", "Cancelada"), true);
    conferir("Em andamento -> Concluída (pular a revisão) é proibido", transicaoValida("Em andamento", "Concluída"), false);
    conferir("Em andamento -> Aberta (voltar) é proibido", transicaoValida("Em andamento", "Aberta"), false);
    conferir("Aberta -> Concluída é proibido", transicaoValida("Aberta", "Concluída"), false);
    conferir("Concluída -> Cancelada é proibido", transicaoValida("Concluída", "Cancelada"), false);
    conferir("Cancelada -> Aberta é proibido", transicaoValida("Cancelada", "Aberta"), false);

    console.log("\n5) podeMudarStatus: o que cada perfil pode fazer com o status (item 2.1)");
    conferir("Administrador conclui qualquer demanda", podeMudarStatus(carla, "Em revisão", 4, "Concluída"), true);
    conferir("Líder cancela uma demanda", podeMudarStatus(rafael, "Aberta", 4, "Cancelada"), true);
    conferir("Membro responsável: Aberta -> Em andamento", podeMudarStatus(marcos, "Aberta", 4, "Em andamento"), true);
    conferir("Membro responsável: Em andamento -> Em revisão", podeMudarStatus(marcos, "Em andamento", 4, "Em revisão"), true);
    conferir("Membro responsável NÃO conclui", podeMudarStatus(marcos, "Em revisão", 4, "Concluída"), false);
    conferir("Membro responsável NÃO cancela", podeMudarStatus(marcos, "Aberta", 4, "Cancelada"), false);
    conferir("Membro NÃO mexe em demanda de outra pessoa", podeMudarStatus(marcos, "Aberta", 5, "Em andamento"), false);
    conferir("Membro NÃO mexe em demanda sem responsável", podeMudarStatus(marcos, "Aberta", null, "Em andamento"), false);

    console.log(`\nResultado: ${total - falhas} de ${total} testes passaram.`);
    if (falhas > 0) {
        process.exitCode = 1;
    }
}

testar()
    .catch((erro) => {
        console.error("\nO teste parou com erro (o Oracle está ligado? o .env está certo?):");
        console.error(erro instanceof Error ? erro.message : erro);
        process.exitCode = 1;
    })
    .finally(() => encerrarBanco());
