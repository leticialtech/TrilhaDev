// Tela: Esqueci a senha - Recuperação
// Reunião 3 - Validação em Java
// Autor: Sabrina Prates dos Santos

// Este arquivo verifica o preenchimento do campo de email cadastrado

document.addEventListener("DOMContentLoaded", function(){
    
    //campo que será validado
    const form = document.querySelector(".login-formulario");
    const campoEmail = document.getElementById("email");

    form.addEventListener("submit", validarFormulario);

    //cparte da validação
    function validarFormulario(evento){

        const emailValido = validarEmail();

        // cancela o envio do formulario caso a validação falhe
        if(!emailValido){
            evento.preventDefault();
        }
    }

    //Validação do campo do email: não pode estar vazio e precisa ter um formato valido
    function validarEmail(){
        const email = campoEmail.value.trim();

        if(email === ""){
            mostrarErro(campoEmail, "Este campo precisa ser preenchido");
            return false;
        }

        //Verifica se tem @ e o ponto após ele ex @gmail.com
        const temArroba = email.includes("@");
        const temPonto = email.includes(".", email.indexOf("@"));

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