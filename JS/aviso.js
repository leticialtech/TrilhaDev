/*
  Aviso de sucesso que surge no canto da tela e some depois de 5 segundos
  Autora: Letícia Leme Medeiros - RA 26001789
  Usado depois de criar ou editar uma demanda (guardarAviso / mostrarAviso)
*/

const CHAVE_AVISO = "avisoPendente";  // nome usado no sessionStorage
const TEMPO_AVISO = 5000;             // quanto tempo o aviso fica na tela (5 segundos)

// Ícone de "certo" (✓) desenhado em SVG, para ficar igual em qualquer computador
const ICONE_AVISO =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" ' +
  'stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

// Guarda o aviso para a PRÓXIMA tela mostrar
function guardarAviso(titulo, detalhe) {
  try {
    sessionStorage.setItem(CHAVE_AVISO, JSON.stringify({ titulo: titulo, detalhe: detalhe || "" }));
  } catch (erro) {
    // sessionStorage bloqueado: a demanda é salva do mesmo jeito, só o aviso não aparece
  }
}

// Mostra o aviso agora, na tela atual
function mostrarAviso(titulo, detalhe) {
  // Se ainda tiver um aviso antigo na tela, tira antes de mostrar o novo
  const anterior = document.querySelector(".aviso");
  if (anterior) {
    anterior.remove();
  }

  const aviso = document.createElement("div");
  aviso.className = "aviso";
  aviso.setAttribute("role", "status"); // leitores de tela leem o aviso em voz alta

  const icone = document.createElement("span");
  icone.className = "aviso-icone";
  icone.setAttribute("aria-hidden", "true");
  icone.innerHTML = ICONE_AVISO;

  // textContent (e não innerHTML) para o título da demanda aparecer como texto, sem virar HTML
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

  // Espera a tela desenhar o aviso escondido e só então coloca a classe que faz ele "surgir"
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      aviso.classList.add("visivel");
    });
  });

  let temporizador = setTimeout(esconder, TEMPO_AVISO);

  function esconder() {
    clearTimeout(temporizador);
    aviso.classList.remove("visivel");
    setTimeout(function () { aviso.remove(); }, 300); // tempo da animação de sumir
  }

  botaoFechar.addEventListener("click", esconder);

  // Mouse em cima: o aviso não some enquanto a pessoa está lendo
  aviso.addEventListener("mouseenter", function () {
    clearTimeout(temporizador);
  });
  aviso.addEventListener("mouseleave", function () {
    temporizador = setTimeout(esconder, 2000);
  });
}

// Ao abrir a tela: se a tela anterior guardou um aviso, mostra e apaga do sessionStorage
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
      mostrarAviso(pendente.titulo, pendente.detalhe);
    });
  } else {
    mostrarAviso(pendente.titulo, pendente.detalhe);
  }
})();
