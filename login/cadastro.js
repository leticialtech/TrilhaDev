// Tela: Cadastro de Usuario
// Reunião 3 - Validação em Java
// Autor: Sabrina Prates dos Santos

// Este arquivo verifica o preenchimento dos campos do cadastro: nome, email e senha

document.addEventListener("DOMContentLoaded", function(){
    //definindo campos que serão validados
    const form = document.querySelector(".login-formulario");
    const campoNome = document.getElementById("nome");
    const campoEmail = document.getElementById("email");
    const campoSenha = document.getElementById("senha");

    form.addEventListener("submit", validarFormulario);

    //chama as 3 validações e decide se o envio continua
    function validarFormulario(evento){

        // guarda o resultado (true/ false) de cada validação
        const nomevalido = validarNome();
        const emailvalido = validarEmail();
        const senhavalida = validarSenha();
        
        // cancela o envio do formulario caso alguma validação falhe
        if(!nomevalido || !emailvalido || !senhavalida){
            evento.preventDefault();
        }
    }

    //Validação do campo nome: nao pode estar vazio e precisa ter pelo menos 3 letras
    function validarNome(){
        const nome= campoNome.value.trim(); //trim remove espaçoes

        if (nome===""){
            mostrarErro(campoNome, "Nome inválido");
            return false;
        }

        if(nome.length < 3){
            mostrarErro(campoNome,"O nome precisa ter no minimo 3 letras");
            return false;
        }

        limparErro(campoNome);
        return true;
    }

    //Validação do campo do email: não pode estar vazio e precisa ter um formato valido
    function validarEmail(){
        const email = campoEmail.value.trim();

        if(email===""){
            mostrarErro(campoEmail, "Email inválido");
            return false;
        }

        //Verifica se tem @ e o ponto após ele ex @gamil.com
        const temArroba = email.includes("@");
        const temPonto = email.includes(".", email.indexOf("@"));

        if(!temArroba || !temPonto){
            mostrarErro(campoEmail, "Digite um email valido");
            return false;
        }

        limparErro(campoEmail);
        return true;
    }

    //Validação da senha: minimo 8 caracteres, com maiusculas, minusculas e número
    function validarSenha(){
        const senha = campoSenha.value;

        if(senha === ""){
            mostrarErro(campoSenha, "A senha é obrigatória");
            return false;
        }

        if(senha.length < 8){
            mostrarErro(campoSenha, "A senha precisa ter 8 caracteres ");
            return false;
        }

        //Variáveis para cada tipo de caractere
        const temMaiuscula = /[A-Z]/.test(senha);
        const temMinuscula = /[a-z]/.test(senha);
        const temNumero = /[0-9]/.test(senha);

        if(!temNumero){
            mostrarErro(campoSenha,"A senha precisa ter numero");
            return false;
        }
        if(!temMaiuscula || !temMinuscula ){
            mostrarErro(campoSenha,"A senha precisa ter letra maiuscula e minuscula");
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
        campo.classList.remove("is-invalid"); // tira a borda vermelha do campo

        const elementoErro = campo.parentElement.querySelector(".mensagem-erro"); // procura a span de erro
        if (elementoErro) { // se ela existir
            elementoErro.innerText = ""; // apaga o texto do erro
        }
    }

});