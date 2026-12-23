// Conta Certa: avisos no celular. verify_jwt desligado: cada porta se autentica.
//  POST /functions/v1/conta-certa   pg_cron com x-cron-secret = segredo contacerta_cron do Vault
//      {"tarefa":"avisos"}   contas abertas que vencem amanhã, um push por dia para todos os aparelhos
//  POST /functions/v1/conta-certa   membro logado (Douglas ou Fabioli)
//      {"acao":"chave"}      chave pública do push (gera o par na primeira vez, direto no Vault)
//      {"acao":"teste"}      aviso de teste nos aparelhos de quem pediu
// Nenhum segredo fica em variável de ambiente nem no código.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { configurarVapid, enviarPush, gerarParVapid, type Carga, type Inscricao } from "./push.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const CHAVE_PUBLICA = Deno.env.get("SUPABASE_ANON_KEY") || "sb_publishable_9DQ3pGVnensKAXdBxtdV3Q_Ud2pUEwK";
const ORIGENS = ["https://contacerta-casa.pages.dev", "http://localhost:8792"];

type Segredo = (nome: string) => Promise<string | null>;

function cors(req: Request) {
  const origem = req.headers.get("Origin") || "";
  const permitida = ORIGENS.includes(origem) || /^https:\/\/[a-z0-9]+\.contacerta-casa\.pages\.dev$/.test(origem);
  return {
    "Access-Control-Allow-Origin": permitida ? origem : ORIGENS[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

function json(req: Request, status: number, corpo: unknown) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
}

// Comparação em tempo constante.
function igual(a: string | null, b: string | null) {
  if (!a || !b) return false;
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

async function rpc(admin: SupabaseClient, nome: string, args?: Record<string, unknown>) {
  const { data, error } = await admin.rpc(nome, args);
  if (error) throw new Error(`${nome}: ${error.message}`);
  return data;
}

const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Na primeira vez gera o par e grava no Vault. Quem grava a privada primeiro é quem grava a pública,
// então duas chamadas ao mesmo tempo nunca deixam um par trocado.
async function chaves(admin: SupabaseClient, segredo: Segredo) {
  let [publica, privada] = await Promise.all([segredo("vapid_publica"), segredo("vapid_privada")]);
  if (publica && privada) return { publica, privada };
  if (!privada) {
    const par = await gerarParVapid();
    const venceu = await rpc(admin, "contacerta_gravar_segredo", { p_nome: "vapid_privada", p_valor: par.privada });
    if (venceu) await rpc(admin, "contacerta_gravar_segredo", { p_nome: "vapid_publica", p_valor: par.publica });
  }
  for (let i = 0; i < 6; i++) {
    [publica, privada] = await Promise.all([segredo("vapid_publica"), segredo("vapid_privada")]);
    if (publica && privada) return { publica, privada };
    await pausa(500);
  }
  throw new Error("Chaves do push incompletas no Vault (contacerta_vapid_publica/privada).");
}

async function avisos(admin: SupabaseClient, segredo: Segredo) {
  const aviso = await rpc(admin, "contacerta_reservar_avisos") as
    { ids: string[]; titulo: string; corpo: string; url: string; inscricoes: Inscricao[] } | null;
  if (!aviso) return { avisos: 0 };
  const liberar = () => rpc(admin, "contacerta_desmarcar_avisos", { p_ids: aviso.ids });
  if (!aviso.inscricoes?.length) { await liberar(); return { avisos: 0, motivo: "nenhum aparelho com aviso ligado" }; }
  try {
    const { publica, privada } = await chaves(admin, segredo);
    configurarVapid(publica, privada);
    const carga: Carga = { titulo: aviso.titulo, corpo: aviso.corpo, url: aviso.url };
    const r = await enviarPush(aviso.inscricoes, carga, (endpoint) => admin.rpc("contacerta_apagar_push", { p_endpoint: endpoint }));
    if (r.enviados === 0) await liberar();
    return { avisos: aviso.ids.length, ...r };
  } catch (e) {
    await liberar();
    throw e;
  }
}

async function teste(admin: SupabaseClient, segredo: Segredo, userId: string) {
  const inscricoes = (await rpc(admin, "contacerta_inscricoes", { p_user: userId })) as Inscricao[];
  if (!inscricoes.length) return { enviados: 0, erros: ["Nenhum aparelho seu ativou os avisos ainda."] };
  const { publica, privada } = await chaves(admin, segredo);
  configurarVapid(publica, privada);
  const carga: Carga = {
    titulo: "Avisos ligados",
    corpo: "Um dia antes de cada vencimento, o Conta Certa avisa aqui.",
    url: "/#/ajustes",
  };
  return await enviarPush(inscricoes, carga, (endpoint) => admin.rpc("contacerta_apagar_push", { p_endpoint: endpoint }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  if (req.method !== "POST") return json(req, 405, { erro: "Método não permitido." });

  const admin = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const segredo: Segredo = async (nome) => (await rpc(admin, "contacerta_ler_segredo", { p_nome: nome })) as string | null;

  try {
    const cron = req.headers.get("x-cron-secret");
    if (cron) {
      if (!igual(cron, await segredo("cron"))) return json(req, 401, { erro: "Não autorizado." });
      const corpo = await req.json().catch(() => ({}));
      if (corpo.tarefa === "avisos") return json(req, 200, await avisos(admin, segredo));
      return json(req, 400, { erro: "Tarefa desconhecida." });
    }

    // Membro logado. O próprio banco decide o acesso (lista de membros e segundo fator).
    const autorizacao = req.headers.get("Authorization") || "";
    const usuario = createClient(SUPABASE_URL, CHAVE_PUBLICA, {
      global: { headers: { Authorization: autorizacao } }, auth: { persistSession: false },
    });
    const { error: semAcesso } = await usuario.rpc("contacerta_eu");
    const { data: quem } = await usuario.auth.getUser(autorizacao.replace(/^Bearer\s+/i, ""));
    if (semAcesso || !quem?.user) return json(req, 403, { erro: "Sem acesso ao Conta Certa." });

    const corpo = await req.json().catch(() => ({}));
    if (corpo.acao === "chave") return json(req, 200, { chave: (await chaves(admin, segredo)).publica });
    if (corpo.acao === "teste") return json(req, 200, await teste(admin, segredo, quem.user.id));
    return json(req, 400, { erro: "Ação desconhecida." });
  } catch (e) {
    console.error(e);
    return json(req, 500, { erro: (e as Error).message });
  }
});
