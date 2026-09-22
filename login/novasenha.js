// Tela: Esqueci a senha
// Reunião 3 - Validação em Java
// Autor: Sabrina Prates dos Santos

// Este arquivo verifica o preenchimento e a confirmação da nova senha

document.addEventListener("DOMContentLoaded", function(){
    //definindo campos que serão validados
    const form = document.querySelector(".login-formulario");
    const campoNovaSenha = document.getElementById("nova-senha");
    const campoConfirmarSenha = document.getElementById("confirmar-senha");

    form.addEventListener("submit", validarFormulario);

    //chama as validações e decide se o envio continua
    function validarFormulario(evento){

        const novaSenhaValida = validarNovaSenha();
        const confirmacaoValida = validarConfirmacaoSenha();

        // cancela o envio do formulario caso alguma validação falhe
        if(!novaSenhaValida || !confirmacaoValida){
            evento.preventDefault();
        }
    }

    //Validação da nova senha: minimo 8 caracteres, com maiuscula, minuscula e número
    function validarNovaSenha(){
        const senha = campoNovaSenha.value;

        if(senha === ""){
            mostrarErro(campoNovaSenha, "A senha é obrigatória");
            return false;
        }

        if(senha.length < 8){
            mostrarErro(campoNovaSenha, "A senha não possui a quantidade de digitos correta");
            return false;
        }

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
        const confirmacao = campoConfirmarSenha.value;
        const senha = campoNovaSenha.value;

        if(confirmacao === ""){
            mostrarErro(campoConfirmarSenha, "A senha precisa ser a mesma da anterior");
            return false;
        }

        if(confirmacao !== senha){
            mostrarErro(campoConfirmarSenha, "As senhas não são iguais");
            return false;
        }

        limparErro(campoConfirmarSenha);
        return true;
    }

    //Mensagem de erro
    function mostrarErro(campo, mensagem) {
        campo.classList.add("is-invalid");

        let elementoErro = campo.parentElement.querySelector(".mensagem-erro");

        if (!elementoErro) {
            elementoErro = document.createElement("span");
            elementoErro.classList.add("mensagem-erro");
            campo.parentElement.appendChild(elementoErro);
        }

        elementoErro.innerText = mensagem;
    }

    // Remove a marcação de erro do campo quando ele passa a ser válido
    function limparErro(campo) {
        campo.classList.remove("is-invalid");

        const elementoErro = campo.parentElement.querySelector(".mensagem-erro");
        if (elementoErro) {
            elementoErro.innerText = "";
        }
    }

});