// Envio pelo número do Douglas, direto na API do NeoGo (POST /send/text, header apikey = token da instância).
// Qualquer resposta fora do 2xx, ou com "error" no corpo, conta como falha e fica registrada: nunca vira sucesso.
// Instância desconectada responde erro aqui, e o app avisa no celular depois de 3 tentativas.
export async function enviarWhatsApp(url: string, token: string, numero: string, texto: string) {
  const resposta = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: token },
    body: JSON.stringify({ number: numero, text: texto }),
    signal: AbortSignal.timeout(30000),
  });
  const corpo = await resposta.text().catch(() => "");
  let erro = "";
  try { erro = String(JSON.parse(corpo)?.error || ""); } catch { /* corpo que não é JSON: vale o status */ }
  if (!resposta.ok || erro) {
    const detalhe = (erro || corpo).slice(0, 150);
    throw new Error(`WhatsApp (NeoGo) respondeu ${resposta.status}${detalhe ? ": " + detalhe : ""}`);
  }
}

// Intervalo entre clientes, pra não parecer disparo em massa.
export const pausa = () => new Promise((r) => setTimeout(r, 2000 + Math.random() * 2000));
