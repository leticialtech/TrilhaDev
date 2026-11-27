/*
  Aviso que surge no canto da tela e some depois de 5 segundos (sucesso ou erro)
  Autora: Letícia Leme Medeiros - RA 26001789
  Usado depois de criar ou editar uma demanda e quando o perfil não pode abrir uma tela
*/

const CHAVE_AVISO = "avisoPendente";  // aviso guardado para a próxima tela
const TEMPO_AVISO = 5000;             // 5 segundos

const ICONES_AVISO = {
  sucesso: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  erro: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 6v8M12 18.5v.01"/></svg>'
};

// Lembra a última tela aberta, para o voltarComAviso() saber para onde voltar
let telaAnterior = null;
try {
  telaAnterior = sessionStorage.getItem("telaAtual");
  sessionStorage.setItem("telaAtual", location.href);
} catch (erro) { /* sem sessionStorage: volta para a listagem */ }

// Guarda o aviso para a próxima tela mostrar (tipo: "sucesso" ou "erro")
function guardarAviso(titulo, detalhe, tipo) {
  try {
    sessionStorage.setItem(CHAVE_AVISO, JSON.stringify({ titulo: titulo, detalhe: detalhe || "", tipo: tipo || "sucesso" }));
  } catch (erro) { /* sem sessionStorage o aviso só não aparece */ }
}

// Perfil sem permissão: volta para a tela anterior e mostra o aviso de erro lá
function voltarComAviso(titulo, detalhe) {
  guardarAviso(titulo, detalhe, "erro");
  const destino = telaAnterior && telaAnterior !== location.href ? telaAnterior : "listagem_demandas.html";
  try { sessionStorage.setItem("telaAtual", destino); } catch (erro) { /* nada */ }
  location.replace(destino); // replace: o botão Voltar do navegador não cai de novo na tela bloqueada
}

// Mostra o aviso agora, na tela atual
function mostrarAviso(titulo, detalhe, tipo) {
  const anterior = document.querySelector(".aviso-flutuante");
  if (anterior) {
    anterior.remove();
  }
  tipo = tipo === "erro" ? "erro" : "sucesso";

  const aviso = document.createElement("div");
  aviso.className = "aviso-flutuante " + tipo;
  aviso.setAttribute("role", tipo === "erro" ? "alert" : "status");

  const icone = document.createElement("span");
  icone.className = "aviso-icone";
  icone.setAttribute("aria-hidden", "true");
  icone.innerHTML = ICONES_AVISO[tipo];

  // textContent: o título da demanda aparece como texto, sem virar HTML
  const textos = document.createElement("div");
  textos.className = "aviso-textos";
  const textoTitulo = document.createElement("strong");
  textoTitulo.className = "aviso-titulo";
  textoTitulo.textContent = titulo;
  textos.append(textoTitulo);
  if (detalhe) {
    const textoDetalhe = document.createElement("span");
    textoDetalhe.className = "aviso-detalhe";
    textoDetalhe.textContent = detalhe;
    textos.append(textoDetalhe);
  }

  const botaoFechar = document.createElement("button");
  botaoFechar.type = "button";
  botaoFechar.className = "aviso-fechar";
  botaoFechar.setAttribute("aria-label", "Fechar aviso");
  botaoFechar.textContent = "×";

  aviso.append(icone, textos, botaoFechar);
  document.body.append(aviso);

  // Coloca a classe que faz o aviso "surgir" depois que a tela desenha ele escondido
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      aviso.classList.add("visivel");
    });
  });

  let temporizador = setTimeout(esconder, TEMPO_AVISO);

  function esconder() {
    clearTimeout(temporizador);
    aviso.classList.remove("visivel");
    setTimeout(function () { aviso.remove(); }, 300);
  }

  botaoFechar.addEventListener("click", esconder);

  // Mouse em cima: não some enquanto a pessoa lê
  aviso.addEventListener("mouseenter", function () {
    clearTimeout(temporizador);
  });
  aviso.addEventListener("mouseleave", function () {
    temporizador = setTimeout(esconder, 2000);
  });
}

// Ao abrir a tela: mostra o aviso guardado pela tela anterior e apaga ele
(function () {
  let pendente = null;
  try {
    pendente = JSON.parse(sessionStorage.getItem(CHAVE_AVISO));
    sessionStorage.removeItem(CHAVE_AVISO);
  } catch (erro) {
    pendente = null;
  }

  if (!pendente || !pendente.titulo) {
    return;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      mostrarAviso(pendente.titulo, pendente.detalhe, pendente.tipo);
    });
  } else {
    mostrarAviso(pendente.titulo, pendente.detalhe, pendente.tipo);
  }
})();
