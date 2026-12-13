// O copiloto: uma etapa por vez, ajuda separada de avanço, e nada que as fontes nao sustentem. So imprime contagem (spoiler).
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { criarBase, liberar, andar, chaveDe, pontosDa, nadaAconteceu, emAndamento, mapa, futuro } from "../src/portao.js";
const c = JSON.parse(fs.readFileSync(new URL("../src/conteudo.json", import.meta.url), "utf8")), base = criarBase(c), A = c.atividades, zero = (n, r) => assert.equal(n, 0, `${r}: ${n} falha(s)`);
const MIS = c.itens.filter((o) => ["missao_secundaria", "tarefa", "missao_principal"].includes(o.c)), S = (capitulo = 5) => ({ capitulo, progresso: {}, marcas: {}, tenho: [] }), textos = (e) => [e.a, e.p, ...(e.h || []), ...(e.n || []), ...(e.v || [])].filter(Boolean);
/** Aplica um pedido do jeito que a API aplica. */
function pede(s, id, fazer, etapa, confirmo) {
  const r = andar(base, s, id, fazer, etapa, confirmo); if (r.erro) return r; if (r.p) s.progresso[r.chave] = { ...r.p, em: String(Date.now()) }; else delete s.progresso[r.chave];
  if (r.fim !== r.era_fim) for (const i of pontosDa(base, s, id)) if (r.fim) s.marcas[i] = "concluido"; else delete s.marcas[i]; return liberar(base, s, id).atividade;
}
const um = new Map(); for (const o of c.itens) if (o.at && !um.has(o.at)) um.set(o.at, o); const membros = [...um.values()], longas = membros.filter((o) => A[o.at].e.length > 2);

test("toda descoberta tem o que fazer, e a primeira etapa nunca vem vazia", () => {
  const d = c.itens.filter((o) => o.k !== "mecanica" && !(o.cap > 3) && o.c !== "missao_principal"); zero(d.filter((o) => !o.at).length, "sem passo a passo"); zero(d.filter((o) => { const a = liberar(base, S(3), o.i).atividade; return !a?.atual?.acao && !a?.atual?.bloqueada && !a?.presa; }).length, "etapa vazia");
  const b = d.filter((o) => liberar(base, S(3), o.i).atividade.atual?.bloqueada).length; assert.ok(b / d.length < 0.01, `comeca bloqueada: ${b} de ${d.length}`);
});
test("ao tocar no ponto so sai a etapa de agora, sem ajuda nenhuma e sem desfecho", () => {
  let futura = 0, ajuda = 0, fim = 0, motivo = 0, presa = 0, fala = 0;
  for (const o of c.itens) { if (!o.at) continue; const at = A[o.at], r = liberar(base, S(), o.i), j = JSON.stringify({ ...r, fontes: 0 }), agora = textos(at.e[0]).join(" ");
    futura += at.e.slice(1).some((e) => e.a.length > 12 && !agora.includes(e.a) && j.includes(JSON.stringify(e.a).slice(1, -1))); if (r.atividade.presa) { presa++; fala += j.includes(JSON.stringify(at.e[0].a).slice(1, -1)); continue; } ajuda += r.atividade.atual.ajudas.length; fim += r.atividade.desfecho !== null || r.atividade.toda !== null;
    motivo += "n" in r.atividade.atual && typeof r.atividade.atual.n !== "number"; }
  zero(futura, "etapa futura vazou"); zero(ajuda, "ajuda sem pedir"); zero(fim, "desfecho sem pedir"); zero(motivo, "motivo sem pedir"); assert.ok(presa > 20); zero(fala, "etapa dita antes da missao que falta");
});
test("pedir dica detalha a mesma etapa e nunca avanca; as dicas acabam", () => {
  let andou = 0, perdeu = 0, infinito = 0, vazou = 0;
  for (const o of membros) { const s = S(), at = A[o.at]; let a = pede(s, o.i, "abrir", 1), n = 0; while (a.atual.mais && n < 20) { const antes = a.atual.ajudas.length + !!a.atual.mapa; a = pede(s, o.i, "dica", a.etapa); n++; andou += a.etapa !== 1; perdeu += a.atual.ajudas.length + !!a.atual.mapa <= antes; }
    infinito += n >= 20; const j = JSON.stringify(a); vazou += at.e.slice(1).some((e) => e.a.length > 12 && !textos(at.e[0]).join(" ").includes(e.a) && j.includes(JSON.stringify(e.a).slice(1, -1))); }
  zero(andou, "dica avancou a etapa"); zero(perdeu, "dica sem nada novo"); zero(infinito, "dica sem fim"); zero(vazou, "dica abriu etapa seguinte");
});
test("concluir mostra a proxima etapa fechada, e tocar duas vezes nao pula etapa", () => {
  let pulou = 0, aberta = 0, perdeu = 0; assert.ok(longas.length > 80);
  for (const o of longas) { const s = S(), a = pede(s, o.i, "concluir", 1); pulou += a.etapa !== 2; aberta += a.atual.ajudas.length; pulou += pede(s, o.i, "concluir", 1).etapa !== 2; pulou += pede(s, o.i, "dica", 1).atual.ajudas.length !== 0; perdeu += pede(s, o.i, "voltar", 2).etapa !== 1; }
  zero(pulou, "pulou"); zero(aberta, "etapa nova ja veio com ajuda"); zero(perdeu, "voltar falhou");
});
test("a solucao completa so sai com confirmacao", () => {
  const o = longas[0], s = S(); assert.equal(andar(base, s, o.i, "solucao", 1).erro, "confirmar"); assert.equal(andar(base, s, o.i, "solucao", 1, "sim").erro, "confirmar"); const a = pede(s, o.i, "solucao", 1, true); assert.equal(a.toda.length, A[o.at].e.length); assert.equal(a.etapa, 1, "ver a solucao nao conclui nada"); assert.equal(andar(base, s, o.i, "qualquer", 1).erro, "pedido_invalido");
});
test("quem toca num ponto do fim sem ter comecado recebe o comeco, e os pontos da atividade andam juntos", () => {
  let n = 0, manda = 0, junto = 0; for (const o of c.itens) if (o.at && A[o.at].k === "cadeia" && o.pe > 1) { n++; const s = S(), a = liberar(base, s, o.i).atividade; manda += (a.fora !== "comece" && !a.presa) || a.etapa !== 1; pede(s, o.i, "concluir", 1); const irmao = base.membros.get(o.at)[0]; junto += liberar(base, s, irmao).atividade.etapa !== 2; }
  assert.ok(n > 60, `pontos de etapa adiantada: ${n}`); zero(manda, "nao mandou comecar"); zero(junto, "progresso separado");
});
test("terminar marca todos os pontos dela; desfazer devolve todos", () => {
  let falta = 0, sobra = 0, fim = 0; for (const o of membros.filter((x) => A[x.at].k === "cadeia")) { const s = S(), a = pede(s, o.i, "tudo", 1); fim += !a.fim; falta += pontosDa(base, s, o.i).some((i) => s.marcas[i] !== "concluido"); pede(s, o.i, "recomecar", 1); sobra += Object.keys(s.marcas).length + Object.keys(s.progresso).length; }
  zero(fim, "nao terminou"); zero(falta, "ponto de fora"); zero(sobra, "sobrou marca");
  const o = membros.find((x) => A[x.at].k === "cadeia" && base.membros.get(x.at).length > 2), s = S(); for (const i of pontosDa(base, s, o.i)) s.marcas[i] = "concluido"; assert.equal(liberar(base, s, o.i).atividade.fim, true, "tudo marcado antes da reforma tambem conta como fim");
});
test("receita tem progresso proprio em cada ponto", () => { const l = c.itens.filter((o) => o.at && A[o.at].k === "receita" && A[o.at].e.length > 1), o = l[0], p = l.find((x) => x.at === o.at && x !== o), s = S(); pede(s, o.i, "concluir", 1); assert.equal(liberar(base, s, o.i).atividade.etapa, 2); assert.equal(liberar(base, s, p.i).atividade.etapa, 1); });
test("em andamento lista o que comecou e nao terminou, e o mapa marca", () => {
  const s = S(), o = longas.find((x) => x.x !== undefined), p = longas.filter((x) => x.x !== undefined)[1]; pede(s, o.i, "concluir", 1); pede(s, p.i, "tudo", 1); assert.deepEqual(emAndamento(base, s).map((x) => [x.id, x.etapa]), [[o.i, 2]]); assert.ok(mapa(base, s).find((x) => x[0] === o.i)[4] & 4);
});
test("o ponto exato de uma etapa de cadeia so sai como ultima dica, e nunca mostra ponto futuro", () => {
  let cedo = 0, futuros = 0; const ex = new Map(c.itens.filter((o) => o.x !== undefined).map((o) => [`${o.x},${o.y}`, o]));
  for (const o of membros.filter((x) => A[x.at].k === "cadeia" && !futuro(S(3), x))) { const s = S(3); let a = pede(s, o.i, "abrir", 1); if (a.atual.bloqueada) continue; cedo += a.atual.mapa !== null && !(a.atual.mapa.length === 1 && a.atual.mapa[0][0] === o.x && a.atual.mapa[0][1] === o.y); for (let n = 0; a.atual.mais && n < 20; n++) a = pede(s, o.i, "dica", a.etapa); futuros += (a.atual.mapa || []).some(([x, y]) => futuro(S(3), ex.get(`${x},${y}`))); }
  zero(cedo, "ponto exato antes da hora"); zero(futuros, "ponto de outro capitulo");
});
test("nada aconteceu so diz o que esta na base, e diz o que as fontes nao sabem", () => {
  let inventa = 0, vazio = 0, futura = 0; const fixos = /^(Você ainda não marcou como feito: |Falta algo que só digo|Só funciona com |Precisa dos dois juntos|As fontes discordam sobre o personagem|Acontece |Só existia até|Deixou de existir|Visto por volta)/;
  for (const o of c.itens) { const r = nadaAconteceu(base, S(), o.i); if (!r || !o.at) continue; const at = A[o.at], meus = new Set([...(at.e[0].n || []), ...(c.gerais[o.c] || [])]); inventa += [...r.certos, ...r.gerais].filter((t) => !meus.has(t) && !fixos.test(t)).length; vazio += !r.certos.length && !r.gerais.length && !r.nao_sei.length && ["evento", "segredo", "missao_secundaria", "tarefa"].includes(o.c);
    futura += at.e.slice(1).some((e) => (e.n || []).some((t) => !meus.has(t) && r.certos.includes(t))); }
  zero(inventa, "motivo sem origem"); zero(vazio, "sem resposta"); zero(futura, "motivo de etapa futura");
});
test("nenhuma orientacao generica, em ingles, com travessao ou texto quebrado", () => {
  const ruim = /\bexplor[ea] (?:com|a região|a área|o local|os arredores)|com calma|(?:existe|há|tem) algo (?:escondido|aqui|por perto)|nas (?:proximidades|redondezas)|fique (?:atento|de olho)|dá para desbloquear algo/i, sujo = /[—–]|\bnull\b|\bundefined\b|\b\d{1,2} ?[ap]m\b|\b(?:after|finish|nearby|the player)\b/i, q = { r: 0, s: 0, curta: 0 };
  for (const v of Object.values(A)) for (const e of v.e) { for (const t of [...textos(e), v.f, v.l, v.t].filter(Boolean)) { q.r += ruim.test(t); q.s += sujo.test(t); } q.curta += e.a.length < 12; } for (const o of c.itens) for (const t of [o.t, o.g, o.j?.[1]].filter(Boolean)) { q.r += ruim.test(t); q.s += sujo.test(t); }
  zero(q.r, "frase generica"); zero(q.s, "texto sujo"); zero(q.curta, "acao sem conteudo");
});
test("toda atividade diz se esta completa, e a incompleta explica o que falta", () => { zero(Object.values(A).filter((v) => !["completa", "parcial", "curta"].includes(v.d)).length, "sem selo"); zero(Object.values(A).filter((v) => v.d === "parcial" && !v.l).length, "parcial sem explicacao"); });
test("faltando missao antes, a ficha manda fazer ela; marcou ou pediu, a etapa aparece", () => {
  const l = c.itens.filter((o) => o.at && !futuro(S(), o) && liberar(base, S(), o.i).atividade.presa); let pronta = 0, pedida = 0, nome = 0; assert.ok(l.length > 20);
  const tudo = { ...S(), marcas: Object.fromEntries(MIS.map((m) => [m.i, "concluido"])) };
  for (const o of l) { const r = liberar(base, S(), o.i); nome += !r.antes.missoes.some((m) => !m.feito); if (!MIS.includes(o)) pronta += !liberar(base, tudo, o.i).atividade.atual; const s = S(); pedida += !pede(s, o.i, "abrir", 1).atual || !liberar(base, s, o.i).atividade.atual; }
  zero(pronta, "marcou tudo e a etapa nao veio"); zero(pedida, "pediu e a etapa nao veio"); zero(nome, "presa sem dizer por que");
});
