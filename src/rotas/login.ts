//Rotas da tela de Login - PI-II-TIME12
//Reunião 4 - API com Express e TypeScript
//Autora: Sabrina Prates dos Santos (Aluna 1)
//Reunião 5 - dados vindos do banco Oracle e GET /usuarios protegido por perfil
//
//O que este arquivo faz:
//POST /login: recebe o e-mail e a senha da tela de login, confere no banco (tabelas
//  USUARIO e PERFIL) e devolve o usuário com o perfil, sem a senha.
//  Respostas: 200 login certo | 400 dados inválidos | 401 e-mail ou senha errados | 500 erro no banco
//GET /usuarios: lista os usuários ativos, sem as senhas. Só Administrador e Líder de
//  Projeto podem ver (regras no permissoes.ts).
//  GET /usuarios?projeto=2: só quem participa do projeto 2 (lista de responsáveis da demanda)
//  Respostas: 200 lista | 400 projeto inválido | 401 sem login | 403 perfil sem permissão | 500 erro no banco

import { Router, Request, Response } from "express";
import { getConn } from "../db";                              
import { usuarioLogado, podeGerenciar, participaDoProjeto } from "../permissoes"; // regras de perfil

const router = Router(); // substitui o "app", funciona para as rotas deste arquivo

// POST /login: confere e-mail e senha no banco e devolve o usuário com o perfil (sem a senha)
router.post("/login", async (req: Request, res: Response) => {
    const { email, senha } = req.body; // dados enviados pela tela (login.js)

    //VALIDAÇÕES// (mesmas regras da tela de login, cada erro com a sua mensagem)
    // a tela já valida, mas o servidor confere de novo: a validação da tela não substitui a do servidor
    // e-mail
    if (!email) {
        return res.status(400).json({ message: "Informe o e-mail" });
    }
    if (!email.includes("@")) {
        return res.status(400).json({ message: "O e-mail precisa ter @" });
    }
    if (!email.includes(".com", email.indexOf("@"))) { // procura ".com" depois do @
        return res.status(400).json({ message: "O e-mail precisa terminar com .com (ex.: nome@pi2.com)" });
    }

    // senha
    if (!senha) {
        return res.status(400).json({ message: "Informe a senha" });
    }
    if (senha.length < 8) {
        return res.status(400).json({ message: "A senha precisa ter pelo menos 8 caracteres" });
    }
    if (!/[A-Z]/.test(senha)) {
        return res.status(400).json({ message: "A senha precisa ter pelo menos uma letra maiúscula" });
    }
    if (!/[a-z]/.test(senha)) {
        return res.status(400).json({ message: "A senha precisa ter pelo menos uma letra minúscula" });
    }
    if (!/[0-9]/.test(senha)) {
        return res.status(400).json({ message: "A senha precisa ter pelo menos um número" });
    }

    let conn; // fica fora do try para o finally conseguir fechar a conexão
    try {
        conn = await getConn(); // pega uma conexão com o banco
        // AS "nome": sem isso o Oracle devolve o nome da coluna em MAIÚSCULAS (NOME); com aspas fica em minúsculas, do jeito que a tela espera
        // :email é trocado pelo valor com segurança (nunca colar o texto do usuário direto no SQL)
        // ativo = 'S': usuário desativado não consegue entrar
        const result = await conn.execute(
            `SELECT u.id_usuario AS "id", u.nome AS "nome", u.email AS "email",
                    u.senha AS "senha", p.nome AS "perfil"
               FROM usuario u
               JOIN perfil p ON p.id_perfil = u.id_perfil
              WHERE u.email = :email
                AND u.ativo = 'S'`,
            { email }
        );
        const usuario: any = result.rows?.[0]; // undefined se o e-mail não existir, rows serve para pegar a primeira linha do resultado (o usuário que tem aquele e-mail)

        // mesma mensagem para e-mail ou senha errados, para não revelar quais e-mails existem
        if (!usuario || usuario.senha !== senha) {
            return res.status(401).json({ message: "E-mail ou senha inválidos" });
        }

        // devolve só os dados que a tela precisa, sem a senha
        return res.status(200).json({
            message: "Login realizado com sucesso",
            usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil }
        });
    } catch (erro) {
        console.error("Erro no login:", erro); // mostra o erro no terminal para quem está programando
        return res.status(500).json({ message: "Erro ao fazer login" });
    } finally {
        if (conn) conn.close(); // devolve a conexão ao banco, dando certo ou errado
    }
});

// GET /usuarios: lista os usuários sem mostrar a senha
// Só Administrador e Líder de Projeto podem ver (o Líder usa para escolher o responsável)
router.get("/usuarios", async (req: Request, res: Response) => { 
    let conn;
    try {
        const logado = await usuarioLogado(req); // quem fez a requisição (cabeçalho usuario-id)

        //PERMISSÕES//
        if (!logado) {
            return res.status(401).json({ message: "Faça login para continuar" });
        }
        if (!podeGerenciar(logado.perfil)) { 
            return res.status(403).json({ message: "Seu perfil não tem permissão para ver os usuários" });
        }

        // ?projeto=2: só as pessoas do projeto 2 (Letícia Leme Medeiros, RA 26001789)
        const textoProjeto = req.query.projeto;
        let idProjeto: number | null = null;
        if (textoProjeto !== undefined) {
            if (typeof textoProjeto !== "string" || !/^\d+$/.test(textoProjeto) || Number(textoProjeto) <= 0) {
                return res.status(400).json({ message: "Projeto inválido" });
            }
            idProjeto = Number(textoProjeto);
            if (!(await participaDoProjeto(logado, idProjeto))) {
                return res.status(403).json({ message: "Você não participa deste projeto" });
            }
        }

        conn = await getConn();
        // lista só os usuários ativos, em ordem alfabética, sem a coluna senha
        const result = await conn.execute(
            `SELECT u.id_usuario AS "id", u.nome AS "nome", u.email AS "email", p.nome AS "perfil"
               FROM usuario u
               JOIN perfil p ON p.id_perfil = u.id_perfil
              WHERE u.ativo = 'S'
              ${idProjeto !== null
                ? "AND u.id_usuario IN (SELECT id_usuario FROM participacao WHERE id_projeto = :projeto)"
                : ""}
              ORDER BY u.nome`,
            idProjeto !== null ? { projeto: idProjeto } : {}
        );
        return res.status(200).json(result.rows ?? []); // ?? []: se não vier nada, devolve lista vazia
    } catch (erro) {
        console.error("Erro ao buscar usuários:", erro);
        return res.status(500).json({ message: "Erro ao listar os usuários" });
    } finally {
        if (conn) conn.close();
    }
});

export default router;