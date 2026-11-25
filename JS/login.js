// Tela: Login
// Autor: Sabrina Prates dos Santos (Aluna 1)
// Reunião 3 - Validação em JavaScript
// Reunião 5 - Integração com a API (POST /login)
//
// O que este arquivo faz:
// 1. Quando a pessoa clica em Entrar, valida o e-mail e a senha na própria tela.
// 2. Se os dois estiverem certos, envia o e-mail e a senha para a API (POST /login).
// 3. Login certo: guarda o usuário logado (sessao.js) e abre o dashboard.
//    Login errado: mostra embaixo do campo a mensagem de erro que a API devolveu.
// Depende do sessao.js (API_URL e salvarUsuarioLogado), que é carregado antes no HTML.

console.log("login.js carregou"); // aparece no Console (F12): confirma que o arquivo foi carregado

// Espera o HTML carregar por completo antes de procurar os campos da tela
document.addEventListener("DOMContentLoaded", function(){
    //definindo campos que serão validados
    const form = document.querySelector(".login-formulario"); 
    const campoEmail = document.getElementById("email");      
    const campoSenha = document.getElementById("senha");      

    // Quando a pessoa clicar em Entrar (evento "submit"), roda a função validarFormulario
    form.addEventListener("submit", validarFormulario);

    //Chama as validações de e-mail e senha e, se as duas passarem, faz o login na API
    function validarFormulario(evento){
        evento.preventDefault(); // impede o envio do formulário para validar os campos antes

        // guarda o resultado (true/ false) de cada validação
        const emailvalido = validarEmail();
        const senhavalida = validarSenha();

        // se todas as validações forem verdadeiras, envia os dados para a API
        if(emailvalido && senhavalida){
            fazerLogin(); // chama a função que envia o e-mail e a senha para a API
        }
        // cancela o envio do formulario caso alguma validação falhe
        if( !emailvalido || !senhavalida){
            evento.preventDefault(); // é o que vai impedir o envio direto do formulário
        }
    }

    //Envia os dados para a API (POST/login). Se o login der certo, guarda o usuário logado (sessao.js)
    //e redireciona para dashboard. Se der errado, mostra a mensagem de erro da API.
    //async/await: a API demora um pouco para responder; o await espera a resposta antes de seguir
    async function fazerLogin(){
        // dados que vão no corpo da requisição
        const dadosLogin = {
            email: campoEmail.value.trim(),
            senha: campoSenha.value.trim()
        };

        try {
            //API_URL esta definida no sessao.js
            const resposta = await fetch(API_URL + "/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json" // avisa que o corpo da requisição é JSON
                },
                body: JSON.stringify(dadosLogin) // transforma o objeto em texto JSON
            });

            const resultado = await resposta.json(); // le o JSON que a API devolveu

            // resposta.ok é true quando a API responde com sucesso (200);
            // nos erros (400 dados inválidos, 401 e-mail ou senha errados) mostra a mensagem da API
            if (!resposta.ok) {
                mostrarErro(campoSenha, resultado.message);
                return;
            }
            salvarUsuarioLogado(resultado.usuario); // guarda o usuário logado (função do sessao.js)
            window.location.href = "dashboard.html"; // redireciona para a tela de dashboard
        } catch (erro) {
            // Se houver algum erro de conexão com a API (ex.: servidor desligado), mostra uma mensagem de erro
            mostrarErro(campoSenha, "Não foi possível conectar ao servidor. Tente novamente mais tarde.");
        }

    }


    //Validação do campo do email: não pode estar vazio e precisa ter um formato valido
    function validarEmail(){
        const email = campoEmail.value.trim();//trim - apaga espaços em branco no inicio e no final do campo

        if(email===""){
            mostrarErro(campoEmail, "Preencha este campo para continuar");
            return false;
        }

        //Verifica se tem @ e o ".com" depois dele (ex.: @gmail.com)
        const temArroba = email.includes("@");
        const temPonto = email.includes(".com", email.indexOf("@"));

        if(!temArroba ){
            mostrarErro(campoEmail, "O email precisa ter @");
            return false;
        }
        if(!temPonto){
            mostrarErro(campoEmail, "O email precisa finalizar com '.com' ");
            return false;
        }

        limparErro(campoEmail);
        return true;
    }

    //Validação da senha: minimo 8 caracteres, com maiusculas, minusculas e número
    function validarSenha(){
        const senha = campoSenha.value.trim();//trim - apaga espaços em branco no inicio e no final do campo

        if(senha === ""){
            mostrarErro(campoSenha, "Preencha este campo para continuar");
            return false;
        }

        if(senha.length < 8){
            mostrarErro(campoSenha, "A senha precisa possuir 8 dígitos");
            return false;
        }

        //Variáveis para cada tipo de caractere (o .test confere se a senha tem pelo menos um)
        const temMaiuscula = /[A-Z]/.test(senha);
        const temMinuscula = /[a-z]/.test(senha);
        const temNumero = /[0-9]/.test(senha);


        if(!temNumero || !temMaiuscula || !temMinuscula ){
            mostrarErro(campoSenha,"A senha deve possuir letra maiuscula, minuscula e número");
            return false;
        }

        limparErro(campoSenha);
        return true;

    }

    //Mensagem de erro
    function mostrarErro(campo, mensagem) {
        campo.classList.add("is-invalid"); // deixa a borda do campo vermelha

        let elementoErro = campo.parentElement.querySelector(".mensagem-erro"); // procura a span de erro dentro da div do campo

        if (!elementoErro) { // se a span de erro ainda não existe
            elementoErro = document.createElement("span"); // cria a span
            elementoErro.classList.add("mensagem-erro"); // aplica o estilo de erro
            campo.parentElement.appendChild(elementoErro); // insere a span dentro da div do campo
        }

        elementoErro.innerText = mensagem; // escreve a mensagem de erro na tela
    }

    // Remove a marcação de erro do campo quando ele passa a ser válido
    function limparErro(campo) {
        campo.classList.remove("is-invalid"); // tira a borda vermelha

        const elementoErro = campo.parentElement.querySelector(".mensagem-erro"); // procura a span de erro
        if (elementoErro) {
            elementoErro.innerText = ""; // apaga o texto do erro
        }
    }

});