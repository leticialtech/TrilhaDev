// Ponte de conexão com o banco - PI-II-TIME12
// Autora: Letícia Leme Medeiros (Aluna 2) - RA 26001789
//
// O que este arquivo faz:
// Reexporta a função obterConexao() de src/banco/conexao.ts com o nome getConn().
// Assim, os arquivos que já usavam getConn() (rotas/login.ts e permissoes.ts)
// continuam funcionando, e todo o sistema usa a mesma conexão (pool) com o Oracle.
export { obterConexao as getConn } from "./banco/conexao";