// Tela: Cadastro de usuário
// Autor: Sabrina Prates dos Santos 26002779
// Reunião 3 - Validação em JavaScript
//
// O que este arquivo faz:
// Confere os campos do cadastro antes do envio: nome, e-mail e senha.
// - Se algum estiver errado, cancela o envio e mostra a mensagem embaixo do campo.
// - Se os três estiverem certos, o formulário segue o envio normal (definido no cadastro.html).
// As regras da senha são as mesmas da tela de login: 8 caracteres, maiúscula, minúscula e número.

// Espera o HTML carregar por completo antes de procurar os campos da tela
document.addEventListener("DOMContentLoaded", function(){
    //definindo campos que serão validados
    const form = document.querySelector(".login-formulario"); // o formulário (classe "login-formulario" no HTML)
    const campoNome = document.getElementById("nome");        // campo de nome (id="nome")
    const campoEmail = document.getElementById("email");      // campo de e-mail (id="email")
    const campoSenha = document.getElementById("senha");      // campo de senha (id="senha")

    // Quando a pessoa clicar em Cadastrar (evento "submit"), roda a função validarFormulario
    form.addEventListener("submit", validarFormulario);

    //chama as 3 validações e decide se o envio continua
    function validarFormulario(evento){

        // guarda o resultado (true/ false) de cada validação
        // (as três rodam sempre, para mostrar todos os erros de uma vez)
        const nomevalido = validarNome();
        const emailvalido = validarEmail();
        const senhavalida = validarSenha();

        // cancela o envio do formulario caso alguma validação falhe
        if(!nomevalido || !emailvalido || !senhavalida){
            evento.preventDefault(); // cancela o envio do formulário (o navegador não vai para a próxima tela)
        }
    }

    //Validação do campo nome: nao pode estar vazio e precisa ter pelo menos 3 letras
    function validarNome(){
        const nome= campoNome.value.trim(); //trim remove os espaços do início e do fim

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

        //Verifica se tem @ e um ponto depois dele (ex.: @gmail.com)
        const temArroba = email.includes("@");
        const temPonto = email.includes(".", email.indexOf("@")); // procura o "." a partir da posição do @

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

        //Variáveis para cada tipo de caractere (o .test confere se a senha tem pelo menos um)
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