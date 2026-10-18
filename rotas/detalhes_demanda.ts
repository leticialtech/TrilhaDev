/*
  Autor: Nicolas Marques Linares - Aluno 5
  RA: 24015266
  Arquivo: rotas/detalhes_demanda.ts
  Projeto Integrador II - Sistema de Acompanhamento de Demandas (demandas.app)
  Reuniao 4: API com Express e TypeScript

  Rotas da tela de Detalhes da Demanda e dos comentarios:
    GET  /demandas/:id              -> todos os campos de uma demanda (escopo 2.2.5)
    GET  /demandas/:id/comentarios  -> comentarios da demanda (escopo 2.2.6)
    POST /demandas/:id/comentarios  -> registra um novo comentario

  Todas as respostas sao em JSON. Erros vem sempre no formato { "erro": "mensagem" }.
  Codigos HTTP usados:
    200 OK          - consulta feita com sucesso
    201 Created     - comentario registrado
    400 Bad Request - dados enviados invalidos (id, texto, usuario ou JSON)
    404 Not Found   - a demanda nao existe

  Este arquivo e registrado no ponto de entrada do servidor com:
    app.use("/demandas", rotasDetalhesDemanda)
  Por isso os caminhos abaixo comecam em "/:id" e nao em "/demandas/:id".
*/

import express from "express";
// "import type" traz apenas os tipos: eles servem para a verificacao do
// TypeScript e sao apagados quando o codigo e executado
import type { Request, Response, NextFunction } from "express";
import { usuarios, projetos, demandas, comentarios } from "../dados/banco_memoria.ts";
import type { Usuario, Demanda, Comentario } from "../dados/banco_memoria.ts";

// =====================================================================
// TIPOS DAS RESPOSTAS
// =====================================================================

// Dados do usuario que podem sair na resposta. "Pick" escolhe so alguns
// campos de Usuario: como email e senha ficam de fora, o TypeScript acusa
// erro se alguma rota tentar devolver a senha.
type UsuarioPublico = Pick<Usuario, "id" | "nome" | "perfil">;

// Demanda completa: no lugar de projetoId e responsavelId, vao os dados
// do projeto e do responsavel, para a tela nao precisar de outras consultas
interface DemandaDetalhada extends Omit<Demanda, "projetoId" | "responsavelId"> {
  projeto: { id: number; nome: string } | null;
  responsavel: UsuarioPublico | null;
}

// Comentario com o nome e o perfil do autor no lugar do usuarioId
interface ComentarioDetalhado extends Omit<Comentario, "usuarioId"> {
  usuario: UsuarioPublico | null;
}

// Parametros da URL destas rotas: o :id chega sempre como texto
type ParametrosId = { id: string };

// =====================================================================
// CONFIGURACAO
// =====================================================================

// O Router agrupa rotas relacionadas em um arquivo separado do ponto de
// entrada, para que cada integrante mantenha as suas rotas no proprio arquivo
const router = express.Router();

// Mesmos limites usados na validacao do frontend (JS/detalhes_demanda.js).
// A API valida de novo porque a requisicao pode nao vir das telas do sistema.
const COMENTARIO_MIN = 5;
const COMENTARIO_MAX = 500;

// =====================================================================
// GET /demandas/:id
// Retorna todos os campos de uma demanda especifica, ou 404 se nao existir.
// =====================================================================
router.get("/:id", (req: Request<ParametrosId>, res: Response) => {
  const demanda = buscarDemanda(req, res);
  if (!demanda) return; // buscarDemanda ja respondeu com 400 ou 404

  res.status(200).json(montarDemanda(demanda));
});

// =====================================================================
// GET /demandas/:id/comentarios
// Lista os comentarios da demanda, do mais recente para o mais antigo
// (mesma ordem da tela). Se a demanda nao tiver comentarios, devolve [].
// =====================================================================
router.get("/:id/comentarios", (req: Request<ParametrosId>, res: Response) => {
  const demanda = buscarDemanda(req, res);
  if (!demanda) return;

  const lista = comentarios
    .filter((comentario) => comentario.demandaId === demanda.id)
    // Datas ISO podem ser comparadas como texto: a maior e a mais recente
    .sort((a, b) => b.dataHora.localeCompare(a.dataHora))
    .map(montarComentario);

  res.status(200).json(lista);
});

// =====================================================================
// POST /demandas/:id/comentarios
// Registra um comentario ligado a demanda e a um usuario (escopo 2.2.6).
// Corpo esperado (JSON): { "usuarioId": 1, "texto": "..." }
// A data e o horario sao definidos aqui pelo servidor, nunca pelo cliente.
// express.json() le o corpo da requisicao e o transforma em objeto (req.body).
// =====================================================================
router.post("/:id/comentarios", express.json(), (req: Request<ParametrosId>, res: Response) => {
  // Primeiro confere a demanda: se ela nao existir, a resposta e 404
  const demanda = buscarDemanda(req, res);
  if (!demanda) return;

  // O corpo vem de fora do sistema, entao e tratado como "unknown":
  // o TypeScript obriga a conferir cada campo antes de usa-lo.
  // (No Express 5, req.body fica undefined quando nao vem um corpo JSON.)
  const corpo: unknown = req.body;
  const dados: Record<string, unknown> =
    typeof corpo === "object" && corpo !== null ? (corpo as Record<string, unknown>) : {};

  // ---------- texto ----------
  // typeof garante que veio um texto (e nao um numero, lista etc.).
  // trim() faz um texto so com espacos contar como vazio.
  if (typeof dados.texto !== "string" || dados.texto.trim().length === 0) {
    responderErro(res, 400, "O texto do comentário é obrigatório e não pode ficar vazio.");
    return;
  }
  const texto = dados.texto.trim();

  if (texto.length < COMENTARIO_MIN) {
    responderErro(res, 400, `O comentário precisa ter pelo menos ${COMENTARIO_MIN} caracteres.`);
    return;
  }
  if (texto.length > COMENTARIO_MAX) {
    responderErro(res, 400, `O comentário pode ter no máximo ${COMENTARIO_MAX} caracteres.`);
    return;
  }

  // ---------- usuario ----------
  // Todo comentario precisa estar ligado a um usuario existente.
  // Enquanto o login nao estiver integrado as telas, o usuario vem no corpo.
  const usuarioId = lerId(dados.usuarioId);
  if (usuarioId === null) {
    responderErro(res, 400, "O usuarioId é obrigatório e deve ser um número inteiro positivo.");
    return;
  }
  const usuario = usuarios.find((u) => u.id === usuarioId);
  if (!usuario) {
    responderErro(res, 400, "O usuário informado não existe.");
    return;
  }

  // ---------- registro ----------
  // Os campos sao montados aqui, um a um: qualquer outro campo enviado pelo
  // cliente (como id ou dataHora) e ignorado.
  const novoComentario: Comentario = {
    id: proximoIdComentario(),
    demandaId: demanda.id,
    usuarioId: usuario.id,
    texto: texto,
    dataHora: new Date().toISOString()   // data e horario do servidor
  };
  comentarios.push(novoComentario);

  // 201 Created: o registro foi criado. Devolve o comentario ja completo.
  res.status(201).json(montarComentario(novoComentario));
});

// =====================================================================
// Tratamento de erro do corpo da requisicao
// Se o cliente enviar um JSON mal formado, o express.json() gera um erro.
// Sem este tratamento, o Express responderia com uma pagina HTML de erro.
// O Express reconhece um tratador de erro por ter 4 parametros.
// =====================================================================
router.use((erro: unknown, req: Request, res: Response, next: NextFunction) => {
  const tipoErro =
    typeof erro === "object" && erro !== null && "type" in erro ? erro.type : undefined;

  if (tipoErro === "entity.parse.failed") {
    responderErro(res, 400, "O corpo da requisição não é um JSON válido.");
    return;
  }
  next(erro); // outros erros seguem para o tratamento padrao do Express
});

// =====================================================================
// FUNCOES DE APOIO
// =====================================================================

// Padroniza as respostas de erro no formato { "erro": "mensagem" }
function responderErro(res: Response, status: number, mensagem: string): void {
  res.status(status).json({ erro: mensagem });
}

// Converte um id (da URL ou do corpo) em numero inteiro positivo.
// Devolve null se o valor nao for valido. Exemplos:
//   "2" -> 2    |   2 -> 2    |   "abc" -> null   |   "0" -> null   |   "1.5" -> null
function lerId(valor: unknown): number | null {
  const texto = String(valor);
  // Expressao regular: so digitos, sem zero a esquerda
  if (!/^[1-9][0-9]*$/.test(texto)) return null;
  return Number(texto);
}

// Le o :id da URL e procura a demanda.
// Se o id for invalido responde 400; se a demanda nao existir responde 404.
// Devolve a demanda encontrada, ou null quando ja respondeu com erro.
function buscarDemanda(req: Request<ParametrosId>, res: Response): Demanda | null {
  const id = lerId(req.params.id);
  if (id === null) {
    responderErro(res, 400, "O id da demanda deve ser um número inteiro positivo.");
    return null;
  }

  const demanda = demandas.find((d) => d.id === id);
  if (!demanda) {
    responderErro(res, 404, `Demanda ${id} não encontrada.`);
    return null;
  }

  return demanda;
}

// Copia so os campos publicos do usuario (sem email e sem senha)
function usuarioPublico(id: number | null): UsuarioPublico | null {
  const usuario = usuarios.find((u) => u.id === id);
  return usuario ? { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil } : null;
}

// Monta a resposta completa da demanda, com os 10 campos do escopo 2.2.5
function montarDemanda(demanda: Demanda): DemandaDetalhada {
  const projeto = projetos.find((p) => p.id === demanda.projetoId);

  return {
    id: demanda.id,
    codigo: demanda.codigo,
    titulo: demanda.titulo,
    descricao: demanda.descricao,
    tipo: demanda.tipo,
    prioridade: demanda.prioridade,
    status: demanda.status,
    projeto: projeto ? { id: projeto.id, nome: projeto.nome } : null,
    // O responsavel pode estar em branco (escopo 2.2.5): nesse caso, null
    responsavel: usuarioPublico(demanda.responsavelId),
    dataCriacao: demanda.dataCriacao,
    dataAtualizacao: demanda.dataAtualizacao,
    prazoFinalizacao: demanda.prazoFinalizacao
  };
}

// Monta a resposta do comentario com o nome e o perfil do autor
function montarComentario(comentario: Comentario): ComentarioDetalhado {
  return {
    id: comentario.id,
    demandaId: comentario.demandaId,
    texto: comentario.texto,
    dataHora: comentario.dataHora,
    usuario: usuarioPublico(comentario.usuarioId)
  };
}

// Proximo id livre: o maior id existente + 1 (no MySQL, o AUTO_INCREMENT faz isso)
function proximoIdComentario(): number {
  return comentarios.reduce((maior, c) => Math.max(maior, c.id), 0) + 1;
}

export default router;
