// Tela: Esqueci a senha - Recuperação
// Autor: Sabrina Prates dos Santos (Aluna 1)
// Reunião 3 - Validação em JavaScript
//
// O que este arquivo faz:
// Confere o e-mail cadastrado antes de seguir para a tela de nova senha.
// - Se o e-mail estiver vazio ou sem o formato certo, cancela o envio e mostra a mensagem.
// - Se estiver certo, o formulário segue para o novasenha.html (definido no action do senha.html).

// Espera o HTML carregar por completo antes de procurar o campo da tela
document.addEventListener("DOMContentLoaded", function(){
    //campo que será validado
    const form = document.querySelector(".login-formulario"); // o formulário (classe "login-formulario" no HTML)
    const campoEmail = document.getElementById("email");      // campo de e-mail (id="email")

    // Quando a pessoa clicar em Prosseguir (evento "submit"), roda a função validarFormulario
    form.addEventListener("submit", validarFormulario);

    //Valida o e-mail e decide se o envio continua
    function validarFormulario(evento){

        const emailValido = validarEmail(); // true se o e-mail estiver certo, false se não

        // cancela o envio do formulario caso a validação falhe
        if(!emailValido){
            evento.preventDefault();
        }
    }

    //Validação do campo do email: não pode estar vazio e precisa ter um formato valido
    function validarEmail(){
        const email = campoEmail.value.trim(); //trim remove os espaços do início e do fim

        if(email === ""){
            mostrarErro(campoEmail, "Este campo precisa ser preenchido");
            return false;
        }

        //Verifica se tem @ e um ponto depois dele (ex.: @gmail.com)
        const temArroba = email.includes("@");
        const temPonto = email.includes(".", email.indexOf("@")); // procura o "." a partir da posição do @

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