//Sessão do usuário
//Reunião 5 - Integração com a API
//Autora: Sabrina Prates dos Santos 26002779
//
//O que este arquivo faz:
//Guarda quem fez login e mantém a pessoa logada ao trocar de tela, até que ela faça logout.
//Os dados ficam no localStorage, um espaço do navegador que continua guardado
//mesmo trocando de página ou fechando a aba.
//É carregado antes do script de cada tela, que pode usar estas funções:
//  - salvarUsuarioLogado(usuario): usada pelo login.js depois do login certo;
//  - obterUsuarioLogado(): devolve quem está logado (ou null);
//  - exibirLogin(): nas telas internas, volta para o login se ninguém entrou;
//  - logout(): sai do sistema;
//  - criarCabecalhos(): cabeçalhos para o fetch, com o id de quem está logado.

const API_URL = "http://localhost:3000"; // URL da API (o servidor Express)

//Guarda no navegador quem fez login
function salvarUsuarioLogado(usuario) {
    localStorage.setItem("usuarioLogado", JSON.stringify(usuario)); // transforma o objeto em texto para guardar no localStorage
}

//Retorna quem está logado (ou null, se ninguém fez login)
function obterUsuarioLogado() {
    return JSON.parse(localStorage.getItem("usuarioLogado")); // transforma o texto em objeto novamente
}

// Telas internas: se não houver usuário logado, redireciona para a tela de login
// Uso no começo do JS da tela:  const usuario = exibirLogin();
function exibirLogin() {
    const usuarioLogado = obterUsuarioLogado();
    if (!usuarioLogado) {
        window.location.href = "login.html"; 
    }
    return usuarioLogado; // retorna o usuário logado para usar na tela (ex.: mostrar o nome e o perfil)
}

//Botão de logout: remove o usuário logado e redireciona para a tela de login
function logout() {
    localStorage.removeItem("usuarioLogado");
    window.location.href = "login.html";
}

//Cabeçalhos para usar no fetch: avisa que é JSON e envia o id do usuário logado
// o servidor usa o "usuario-id" para conferir as permissões de acesso do perfil
// Uso:  fetch(API_URL + "/usuarios", { headers: criarCabecalhos() })
function criarCabecalhos(){
    const usuarioLogado = obterUsuarioLogado();
    if (!usuarioLogado) { // ninguém logado: só avisa que o corpo é JSON
        return {
            "Content-Type": "application/json"  // cabeçalhos para avisar que o corpo da requisição é JSON
        };
    }
    return {
        "Content-Type": "application/json",
        "usuario-id": String(usuarioLogado.id) 
    };
}