//Sessão do usuário
//Reunião 5 - Integração com a API
//Autora: Sabrina Prates dos Santos
//Guarda quem fez login e mantém a pessoa logada ao trocar de tela, até que ela faça logout ou feche o navegador.

const API_URL = "http://localhost:3000"; // URL da API

//Guarda no navegador quem fez login
function salvarUsuarioLogado(usuario) {
    localStorage.setItem("usuarioLogado", JSON.stringify(usuario)); // transforma o objeto em texto para guardar no localStorage
}

//Retorna quem está logado
function obterUsuarioLogado() {
    return JSON.parse(localStorage.getItem("usuarioLogado")); // transforma o texto em objeto novamente
}

// Telas internas: se não houver usuário logado, redireciona para a tela de login
function exibirLogin() {
    const usuarioLogado = obterUsuarioLogado();
    if (!usuarioLogado) {
        window.location.href = "login.html";
    }
    return usuarioLogado; // retorna o usuário logado para usar na tela
}

//Botão de logout: remove o usuário logado e redireciona para a tela de login
function logout() {
    localStorage.removeItem("usuarioLogado"); 
    window.location.href = "login.html"; 
}

//Cabeçalhos para usar no fetch: avisa que é JSON e envia o usuário logado
// o servidor usa o usuario para conferir as permissões de acesso do perfil
function criarCabecalhos(){
    const usuarioLogado = obterUsuarioLogado();
    if (!usuarioLogado) {
        return {
            "Content-Type": "application/json"
        };
    }
    return {
        "Content-Type": "application/json",
        "usuario-id": String(usuarioLogado.id)
    };
}