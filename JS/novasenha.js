// Tela: Login - nova senha (Alterar senha)
// Autor: Sabrina Prates dos Santos (Aluna 1)
// Reunião 3 - Validação em JavaScript
//
// O que este arquivo faz:
// Confere a nova senha e a confirmação antes de voltar para a tela de login.
// - A nova senha precisa seguir as regras do sistema: 8 caracteres, letra maiúscula,
//   letra minúscula e número (as mesmas do login e do cadastro).
// - A confirmação precisa ser igual à nova senha.
// Se algo estiver errado, cancela o envio e mostra a mensagem embaixo do campo;
// se estiver tudo certo, o formulário segue para o login.html (definido no action do novasenha.html).

// Espera o HTML carregar por completo antes de procurar os campos da tela
document.addEventListener("DOMContentLoaded", function(){
    //definindo campos que serão validados
    const form = document.querySelector(".login-formulario");                  // o formulário (classe "login-formulario" no HTML)
    const campoNovaSenha = document.getElementById("nova-senha");              // campo da nova senha (id="nova-senha")
    const campoConfirmarSenha = document.getElementById("confirmar-senha");    // campo de confirmação (id="confirmar-senha")

    // Quando a pessoa clicar em Salvar nova senha (evento "submit"), roda a função validarFormulario
    form.addEventListener("submit", validarFormulario);

    //chama as validações e decide se o envio continua
    function validarFormulario(evento){

        // guarda o resultado (true/ false) de cada validação
        // (as duas rodam sempre, para mostrar todos os erros de uma vez)
        const novaSenhaValida = validarNovaSenha();
        const confirmacaoValida = validarConfirmacaoSenha();

        // cancela o envio do formulario caso alguma validação falhe
        if(!novaSenhaValida || !confirmacaoValida){
            evento.preventDefault();
        }
    }

    //Validação da nova senha: minimo 8 caracteres, com maiuscula, minuscula e número
    function validarNovaSenha(){
        const senha = campoNovaSenha.value; // texto digitado no campo da nova senha

        if(senha === ""){
            mostrarErro(campoNovaSenha, "Preencha este campo para prosseguir");
            return false;
        }

        if(senha.length < 8){
            mostrarErro(campoNovaSenha, "A senha deve possuir 8 digitos");
            return false;
        }

        // Variáveis para cada tipo de caractere (o .test confere se a senha tem pelo menos um)
        const temMaiuscula = /[A-Z]/.test(senha);
        const temMinuscula = /[a-z]/.test(senha);
        const temNumero = /[0-9]/.test(senha);

        if(!temNumero || !temMaiuscula || !temMinuscula){
            mostrarErro(campoNovaSenha, "A senha precisa ter letra maiuscula, minuscula e número");
            return false;
        }

        limparErro(campoNovaSenha);
        return true;
    }

    //Validação da confirmação: não pode estar vazia e precisa ser igual à nova senha
    function validarConfirmacaoSenha(){
        const confirmacao = campoConfirmarSenha.value; // o que foi digitado na confirmação
        const senha = campoNovaSenha.value;            // o que foi digitado na nova senha

        if(confirmacao === ""){
            mostrarErro(campoConfirmarSenha, "A senha precisa ser a mesma da anterior");
            return false;
        }

        // !== compara se os dois textos são diferentes
        if(confirmacao !== senha){
            mostrarErro(campoConfirmarSenha, "As senhas não são iguais");
            return false;
        }

        limparErro(campoConfirmarSenha);
        return true;
    }

    //Mensagem de erro: deixa a borda do campo vermelha e escreve a mensagem embaixo dele
    function mostrarErro(campo, mensagem) {
        campo.classList.add("is-invalid"); // borda vermelha (estilo no login.css)

        let elementoErro = campo.parentElement.querySelector(".mensagem-erro"); // procura a span de erro do campo

        if (!elementoErro) { // se a span de erro ainda não existe, cria e coloca embaixo do campo
            elementoErro = document.createElement("span");
            elementoErro.classList.add("mensagem-erro");
            campo.parentElement.appendChild(elementoErro);
        }

        elementoErro.innerText = mensagem; // escreve a mensagem de erro na tela
    }

    // Remove a marcação de erro do campo quando ele passa a ser válido
    function limparErro(campo) {
        campo.classList.remove("is-invalid"); // tira a borda vermelha

        const elementoErro = campo.parentElement.querySelector(".mensagem-erro");
        if (elementoErro) {
            elementoErro.innerText = ""; // apaga o texto do erro
        }
    }

});