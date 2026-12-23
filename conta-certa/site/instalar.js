// Instalar como app. O service worker é registrado já na tela de entrar.
let pedidoInstalacao = null;

function appInstalado() {
  return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}
function ehIphone() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
function pushSuportado() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  pedidoInstalacao = e;
  document.dispatchEvent(new Event("instalacao-mudou"));
});
window.addEventListener("appinstalled", () => {
  pedidoInstalacao = null;
  document.dispatchEvent(new Event("instalacao-mudou"));
});

async function instalarApp() {
  if (!pedidoInstalacao) return false;
  pedidoInstalacao.prompt();
  await pedidoInstalacao.userChoice.catch(() => null);
  pedidoInstalacao = null;
  document.dispatchEvent(new Event("instalacao-mudou"));
  return true;
}

function passosInstalar() {
  if (appInstalado()) return '<p class="desc">Você está usando o app instalado.</p>';
  if (pedidoInstalacao) return '<p class="desc">Coloca o Conta Certa na tela de início, com ícone próprio e sem a barra do navegador.</p><button class="btn" data-acao="instalar">Instalar app</button>';
  if (ehIphone()) {
    return `<ol class="passos">
      <li>Abra <b>contacerta-casa.pages.dev</b> no <b>Safari</b></li>
      <li>Toque em <b>Compartilhar</b> (o quadrado com a seta para cima)</li>
      <li>Escolha <b>Adicionar à Tela de Início</b> e confirme</li>
      <li>Abra pelo ícone novo e entre com seu e-mail e senha</li></ol>
      <p class="desc">No iPhone, o aviso de vencimento só funciona com o app aberto pelo ícone da tela de início.</p>`;
  }
  return '<p class="desc">No Android e no computador, abra o menu do navegador (⋮) e toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</p>';
}

window.instalacao = { appInstalado, ehIphone, pushSuportado, instalarApp, passosInstalar };
