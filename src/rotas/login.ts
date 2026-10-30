// Rotas da tela de Login - PI-II-TIME12
// Reunião 4 - API com Express e TypeScript | Autora: Sabrina Prates dos Santos (Aluna 1)

import { Router, Request, Response } from "express";
import { usuarios } from "../dados/dadosTeste";

const router = Router(); // substitui o "app", funciona para as rotas deste arquivo

// POST /login: confere e-mail e senha e devolve o usuário com o perfil (sem a senha)
router.post("/login", (req: Request, res: Response) => {
    const { email, senha } = req.body;

    //VALIDAÇÕES//
    if (!email || !senha) {
        return res.status(400).json({ message: "E-mail e senha são obrigatórios" });
    }

    if (!email.includes("@")) {
        return res.status(400).json({ message: "O e-mail precisa ter @" });
    }

    const usuario = usuarios.find((item) => item.email === email && item.senha === senha);

    if (!usuario) {
        return res.status(401).json({ message: "E-mail ou senha inválidos" });
    }

    return res.status(200).json({
        message: "Login realizado com sucesso",
        usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil }
    });
});

// GET /usuarios: lista os usuários sem mostrar a senha
router.get("/usuarios", (req: Request, res: Response) => {
    const lista = usuarios.map((item) => {
        return { id: item.id, nome: item.nome, email: item.email, perfil: item.perfil };
    });
    return res.status(200).json(lista);
});

export default router;