// Tela: Login
// Reunião 3 - Validação em Java
// Autor: Sabrina Prates dos Santos

// Este arquivo verifica o preenchimento dos campos do cadastro: nome, email e senha
//Envia os dados para a API (POST/login). Se o login der certo,
//guarda o usuário logado (sessao.js) e redireciona para dashboard. Se der errado, mostra a mensagem de erro da API.

console.log("login.js carregou");

document.addEventListener("DOMContentLoaded", function(){
    //definindo campos que serão validados
    const form = document.querySelector(".login-formulario");
    const campoEmail = document.getElementById("email");
    const campoSenha = document.getElementById("senha");

    form.addEventListener("submit", validarFormulario);

    //chama as 3 validações e decide se o envio continua
    function validarFormulario(evento){
        evento.preventDefault(); // impede o envio do formulário para validar os campos antes

        // guarda o resultado (true/ false) de cada validação
        const emailvalido = validarEmail();
        const senhavalida = validarSenha();
        
        // se todas as validações forem verdadeiras, envia os dados para a API
        if(emailvalido && senhavalida){
            fazerLogin(); // 
        }
        // cancela o envio do formulario caso alguma validação falhe
        if( !emailvalido || !senhavalida){
            evento.preventDefault(); // é o que vai impedir o envio direto do formulário
        }
    }

    //Envia os dados para a API (POST/login). Se o login der certo, guarda o usuário logado (sessao.js) 
    //e redireciona para dashboard. Se der errado, mostra a mensagem de erro da API.
    async function fazerLogin(){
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
                body: JSON.stringify(dadosLogin)
            });

            const resultado = await resposta.json(); // le o JSON que a API devolveu

            if (!resposta.ok) {
                mostrarErro(campoSenha, resultado.message);
                return;
            }
            salvarUsuarioLogado(resultado.usuario); // guarda o usuário logado
            window.location.href = "dashboard.html"; // redireciona para a tela de dashboard
        } catch (erro) {
            // Se houver algum erro de conexão com a API, mostra uma mensagem de erro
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

        //Verifica se tem @ e o ponto após ele ex @gamil.com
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

        //Variáveis para cada tipo de caractere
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
        campo.classList.remove("is-invalid"); 

        const elementoErro = campo.parentElement.querySelector(".mensagem-erro"); // procura a span de erro
        if (elementoErro) {
            elementoErro.innerText = ""; // apaga o texto do erro
        }
    }

});