#!/usr/bin/env python3
"""Monta os containers (web e server) de uma landing page da agencia, no padrao que esta no ar na Orbya,
que por sua vez veio da Agari. Serve para qualquer site que empurra `Lead` e `IniciouFormulario` no dataLayer
com os campos nome, telefone, email, form_id e cta_origem.

  python montar_landing.py --conta 6436156501 --cliente "Noi Estúdio" --sem-email [--ga4 G-XXXX]
      [--pixel 123] [--gads 123 --gads-label abc] [--servidor https://servidor.dominio.com.br] [--so web|server]
  python montar_landing.py --simular --cliente "Teste"      (nao chama a API: confere nomes e referencias)

- A conta do GTM precisa existir (a API nao cria conta). Container que falta e criado.
- Escreve so no Default Workspace e nunca publica. Idempotente por nome: rodar de novo pula o que ja existe.
- Variavel `00 |` que ficou com valor de exemplo e atualizada quando o ID chega numa rodada seguinte.
- Tag cujo ID ainda nao foi informado nasce pausada. Despausar e no GTM (ou `gtm.py update`), junto com o ID.
- event_id: sempre `{{api-event_id}}`, direto (decisao do Douglas, 08/12/2026). Nao usar o event_id do site.
- O token da CAPI nunca vai na linha de comando: `--token-env NOME` le a variavel do .env da raiz.
"""
import argparse
import re
import sys
import time

sys.path.insert(0, ".")
sys.stdout.reconfigure(encoding="utf-8")

ap = argparse.ArgumentParser()
ap.add_argument("--conta")
ap.add_argument("--cliente", required=True)
ap.add_argument("--ga4")
ap.add_argument("--pixel")
ap.add_argument("--gads")
ap.add_argument("--gads-label")
ap.add_argument("--servidor")
ap.add_argument("--token-env", help="nome da variavel do .env com o token da CAPI")
ap.add_argument("--sem-email", action="store_true", help="formulario sem campo de e-mail")
ap.add_argument("--so", choices=["web", "server"])
ap.add_argument("--simular", action="store_true")
a = ap.parse_args()
if not a.simular and not a.conta:
    sys.exit("ERRO: informe --conta (numero da conta no GTM)")

criados = []      # (tipo, body), para a conferencia de referencias
falso_id = [100]


def ex(req):
    from googleapiclient.errors import HttpError
    for n in range(6):
        try:
            r = req.execute()
            time.sleep(4.2)   # cota: ~15 chamadas por minuto
            return r
        except HttpError as e:
            if e.resp.status != 429:
                raise
            time.sleep(30 * (n + 1))
    sys.exit("ERRO: cota da API estourada, tentar de novo mais tarde")


token = None
if not a.simular:
    from gtmlib import load_env, service
    token = load_env()[a.token_env] if a.token_env else None
    CT = service().accounts().containers()
    W = CT.workspaces()


def T(k, v):
    return {"type": "template", "key": k, "value": v}


def B(k, v):
    return {"type": "boolean", "key": k, "value": "true" if v else "false"}


def MAPAS(k, pares, kn, vn):
    return {"type": "list", "key": k, "list": [{"type": "map", "map": [T(kn, x), T(vn, y)]} for x, y in pares]}


def container(nome, uso):
    if a.simular:
        return {"publicId": f"GTM-SIM-{uso}", "path": "sim"}, "sim"
    parent = f"accounts/{a.conta}"
    tem = [c for c in ex(CT.list(parent=parent)).get("container", []) if uso in [u.lower() for u in c["usageContext"]]]
    if len(tem) > 1:
        sys.exit(f"ERRO: a conta tem {len(tem)} containers {uso}; conferir antes: {[c['name'] for c in tem]}")
    c = tem[0] if tem else ex(CT.create(parent=parent, body={"name": nome, "usageContext": [uso]}))
    print(f"container {uso}:", c["publicId"], c["name"], "(ja existia)" if tem else "(criado)")
    return c, ex(W.list(parent=c["path"]))["workspace"][0]["path"]


class Area:
    """Um workspace: le o que existe e cria o que falta."""

    def __init__(self, ws):
        self.ws, self.cache = ws, {}

    def lista(self, col, chave):
        if col not in self.cache:
            r = {} if a.simular else ex(getattr(W, col)().list(parent=self.ws))
            self.cache[col] = {x["name"]: x for x in r.get(chave, [])}
        return self.cache[col]

    def cria(self, col, chave, body):
        tem = self.lista(col, chave)
        if body["name"] in tem:
            return tem[body["name"]]
        criados.append((col, body))
        if a.simular:
            falso_id[0] += 1
            r = {**body, "triggerId": str(falso_id[0])}
        else:
            r = ex(getattr(W, col)().create(parent=self.ws, body=body))
        tem[body["name"]] = r
        print(f"  {chave}: {body['name']}" + (" (pausada)" if body.get("paused") else ""))
        return r

    def builtins(self, tipos):
        if a.simular:
            return
        tem = {b["type"] for b in ex(W.built_in_variables().list(parent=self.ws)).get("builtInVariable", [])}
        falta = [t for t in tipos if t not in tem]
        if falta:
            ex(W.built_in_variables().create(parent=self.ws, type=falta))

    def galeria(self, nome, owner, repo):
        if a.simular:
            return f"cvt_{repo}"
        t = self.lista("templates", "template").get(nome) or ex(W.templates().import_from_gallery(
            parent=self.ws, galleryOwner=owner, galleryRepository=repo, acknowledgePermissions=True))
        g = t.get("galleryReference", {}).get("galleryTemplateId")
        return f"cvt_{g}" if g else f"cvt_{t['containerId']}_{t['templateId']}"

    def var(self, nome, tipo, params):
        self.cria("variables", "variable", {"name": nome, "type": tipo, "parameter": params})

    def const(self, nome, valor, exemplo):
        v = self.lista("variables", "variable").get(nome)
        if v and valor and v["parameter"][0]["value"] != valor:
            atual = v["parameter"][0]["value"]
            if not atual.startswith("__"):
                sys.exit(f"ERRO: {nome} ja tem outro valor. Conferir antes de trocar.")
            ex(W.variables().update(path=v["path"], body={**v, "parameter": [T("value", valor)]}))
            print(f"  variable: {nome} preenchida")
        elif not v:
            self.var(nome, "c", [T("value", valor or exemplo)])

    def confere(self):
        if a.simular:
            return
        q = ex(W.quick_preview(path=self.ws))
        print("compilacao:", "ERRO " + str(q.get("compilerError")) if q.get("compilerError") else "OK")


def monta_web():
    c, ws = container(f"[WEB] - {a.cliente}", "web")
    z = Area(ws)
    z.builtins(["pageUrl", "pageHostname", "pagePath", "referrer", "event"])
    META = z.galeria("Meta Pixel", "facebook", "GoogleTagManager-WebTemplate-For-FacebookPixel")
    EVID = z.galeria("Event Id", "mbaersch", "event-id")

    z.const("00 | id-ga4", a.ga4, "__GA4_MEASUREMENT_ID__")
    z.const("00 | id-meta ads", a.pixel, "__META_PIXEL_ID__")
    z.const("00 | id-google ads", a.gads, "__GOOGLE_ADS_CONVERSION_ID__")
    z.const("00 | id-google ads-lead", a.gads_label, "__GOOGLE_ADS_LABEL_LEAD__")
    z.const("00 | api-transport_url", a.servidor, "__SERVER_URL__")
    for campo in ["nome", "telefone", "form_id", "cta_origem"] + ([] if a.sem_email else ["email"]):
        z.var(f"dlv - {campo}", "v", [{"type": "integer", "key": "dataLayerVersion", "value": "2"},
                                      B("setDefaultValue", False), T("name", campo)])
    z.var("cookie-ga", "k", [B("decodeCookie", False), T("name", "_ga")])
    z.var("api-event_id", EVID, [B("useCustomEventCounter", False)])

    def js(nome, corpo):
        z.var(nome, "jsm", [T("javascript", "function () {\n" + corpo + "\n}")])

    js("lead - primeiro nome", "  var n = ({{dlv - nome}} || '').trim().toLowerCase().split(/\\s+/);\n  return n[0] || undefined;")
    js("lead - sobrenome", "  var n = ({{dlv - nome}} || '').trim().toLowerCase().split(/\\s+/);\n"
                           "  return n.length > 1 ? n[n.length - 1] : undefined;")
    js("lead - telefone digitos", "  // o site manda 55 + DDD + numero, so digitos\n"
                                  "  var t = String({{dlv - telefone}} || '').replace(/\\D/g, '');\n  return t || undefined;")
    js("lead - telefone e164", "  var t = {{lead - telefone digitos}};\n  return t ? '+' + t : undefined;")
    if not a.sem_email:
        js("lead - email", "  var e = ({{dlv - email}} || '').trim().toLowerCase();\n  return e || undefined;")
    mail = [] if a.sem_email else [T("email", "{{lead - email}}")]
    z.var("user_data - google", "awec", [T("mode", "MANUAL"), T("phone_number", "{{lead - telefone e164}}")] + mail)

    def ce(evento):
        return z.cria("triggers", "trigger", {"name": f"CE | {evento}", "type": "customEvent", "customEventFilter": [
            {"type": "equals", "parameter": [T("arg0", "{{_event}}"), T("arg1", evento)]}]})["triggerId"]

    LEAD, INICIO = ce("Lead"), ce("IniciouFormulario")
    ALL, INIT = "2147479553", "2147479573"

    def tag(nome, tipo, params, gatilho, pronta):
        z.cria("tags", "tag", {"name": nome, "type": tipo, "parameter": params, "firingTriggerId": [gatilho],
                               "tagFiringOption": "oncePerEvent", "paused": not pronta})

    def ga4(nome, evento, extras, gatilho, pronta=bool(a.ga4)):
        tag(nome, "gaawe", [T("eventName", evento), T("measurementIdOverride", "{{00 | id-ga4}}"), B("sendEcommerceData", False),
                            MAPAS("eventSettingsTable", extras, "parameter", "parameterValue")], gatilho, pronta)

    def meta(nome, evento, matching, gatilho):
        # Sem matching, a lista tem que sumir da tag (e nao ir vazia): qualquer lista no PageView, ate so com
        # external_id, faz a Meta ignorar nome/telefone/email do Lead ("Duplicate Pixel ID"). Testado em 15/12/2026.
        lista = [MAPAS("advancedMatchingList", matching, "name", "value")] if matching else []
        tag(nome, META, [T("pixelId", "{{00 | id-meta ads}}"), T("eventName", "standard"), T("standardEventName", evento),
                         T("eventId", "{{api-event_id}}"), B("advancedMatching", bool(matching)), B("consent", True),
                         B("disableAutoConfig", False), B("disablePushState", False), B("enhancedEcommerce", False),
                         B("useGA4Ecommerce", False), B("objectPropertiesFromVariable", False), B("dpoLDU", False)]
            + lista, gatilho, bool(a.pixel))

    form = [("form_id", "{{dlv - form_id}}"), ("cta_origem", "{{dlv - cta_origem}}")]
    tag("[GA4] 1 | Tag do Google", "googtag", [T("tagId", "{{00 | id-ga4}}"),
        MAPAS("configSettingsTable", [("send_page_view", "true")], "parameter", "parameterValue")], INIT, bool(a.ga4))
    ga4("[GA4] 2 | form_start", "form_start", form, INICIO)
    ga4("[GA4] 3 | generate_lead", "generate_lead", form, LEAD)

    ext = [("external_id", "{{cookie-ga}}")]
    meta("[Meta Ads] 1 | PageView", "PageView", [], ALL)  # sem contato de proposito, ver meta()
    meta("[Meta Ads] 2 | Lead", "Lead", [("fn", "{{lead - primeiro nome}}"), ("ln", "{{lead - sobrenome}}")]
         + ([] if a.sem_email else [("em", "{{lead - email}}")]) + [("ph", "{{lead - telefone digitos}}")] + ext, LEAD)

    tag("[Google Ads] 0 | Vinculador de conversões", "gclidw", [B("enableCrossDomain", False),
        B("enableUrlPassthrough", False), B("enableCookieOverrides", False)], ALL, True)
    tag("[Google Ads] 1 | Remarketing", "sp", [T("conversionId", "{{00 | id-google ads}}"), B("enableConversionLinker", True),
        B("enableDynamicRemarketing", False), T("conversionCookiePrefix", "_gcl"), T("customParamsFormat", "NONE"),
        B("rdp", False)], ALL, bool(a.gads))
    tag("[Google Ads] 2 | Lead", "awct", [T("conversionId", "{{00 | id-google ads}}"), T("conversionLabel", "{{00 | id-google ads-lead}}"),
        T("orderId", "{{api-event_id}}"), B("enableConversionLinker", True), T("conversionCookiePrefix", "_gcl"),
        B("enableEnhancedConversion", True), T("cssProvidedEnhancedConversionValue", "{{user_data - google}}"),
        B("enableNewCustomerReporting", False), B("enableProductReporting", False), B("enableShippingData", False),
        B("rdp", False)], LEAD, bool(a.gads and a.gads_label))

    # API: GA4 -> servidor da Stape -> Meta CAPI. So ligam com servidor, GA4 e pixel prontos.
    api = [("transport_url", "{{00 | api-transport_url}}"), ("first_party_collection", "true"), ("event_id", "{{api-event_id}}")]
    pronta = bool(a.servidor and a.ga4 and a.pixel)
    ga4("[API] 1 | PageView", "page_view", api, ALL, pronta)
    ga4("[API] 2 | Lead", "Lead", api + ([] if a.sem_email else [("user_data.email_address", "{{lead - email}}")]) + [
        ("user_data.phone_number", "{{lead - telefone e164}}"), ("user_data.address.first_name", "{{lead - primeiro nome}}"),
        ("user_data.address.last_name", "{{lead - sobrenome}}"), ("form_id", "{{dlv - form_id}}")], LEAD, pronta)
    z.confere()
    return c["publicId"]


def monta_server(web_id):
    _, ws = container(f"[SERVER] - {a.cliente}", "server")
    z = Area(ws)
    z.builtins(["clientName", "eventName", "visitorRegion"])
    CAPI = z.galeria("Facebook Conversion API", "stape-io", "facebook-tag")
    z.const("00 | META ADS | Pixel Id", a.pixel, "__META_PIXEL_ID__")
    z.const("00 | META ADS | Token Id", token, "__META_CAPI_ACCESS_TOKEN__")
    z.const("00 | GA4 Id", a.ga4, "__GA4_MEASUREMENT_ID__")
    for h in ["x-stape-user-id", "x-gclb-country", "x-gclb-region", "x-geo-city", "x-geo-postalcode"]:
        z.var(h, "rh", [T("headerName", h)])
    z.cria("clients", "client", {"name": "GA4", "type": "gaaw_client", "parameter": [
        B("activateDefaultPaths", True), T("cookieManagement", "server"), T("cookieName", "FPID"),
        T("cookieDomain", "auto"), T("cookiePath", "/"), T("cookieMaxAgeInSec", "63072000")]})
    # so o container web deste cliente: nunca copiar o ID liberado de outro
    z.cria("clients", "client", {"name": "Proxy da web", "type": "gtm_client", "parameter": [
        B("activateResponseCompression", True), B("isPathMandatory", False), B("activateGeoResolution", True),
        {"type": "list", "key": "allowedContainerIds", "list": [{"type": "map", "map": [T("containerId", web_id)]}]},
        T("region", "{{Visitor Region}}")]})

    def trg(nome):   # todos os eventos (.+), como na Agari
        return z.cria("triggers", "trigger", {"name": nome, "type": "always", "filter": [
            {"type": "contains", "parameter": [T("arg0", "{{Client Name}}"), T("arg1", "GA4")]},
            {"type": "matchRegex", "parameter": [T("arg0", "{{Event Name}}"), T("arg1", ".+")]}]})["triggerId"]

    tmeta, tga4 = trg("Todos Eventos Meta"), trg("Todos os Eventos GA4")
    z.cria("tags", "tag", {"name": "GA4 Todos Os Eventos", "type": "sgtmgaaw", "firingTriggerId": [tga4], "paused": not a.ga4,
        "parameter": [B("redactVisitorIp", False), T("epToIncludeDropdown", "all"), T("upToIncludeDropdown", "all"),
                      T("measurementId", "{{00 | GA4 Id}}")]})
    # a da Meta nasce sempre pausada: liga so depois do servidor no ar e do teste
    z.cria("tags", "tag", {"name": "META ADS Todos Os Eventos", "type": CAPI, "firingTriggerId": [tmeta], "paused": True,
        "parameter": [T("adStorageConsent", "optional"), T("logType", "debug"), B("generateFbp", True),
                      MAPAS("userDataList", [("external_id", "{{x-stape-user-id}}"), ("zp", "{{x-geo-postalcode}}"),
                                             ("country", "{{x-gclb-country}}"), ("st", "{{x-gclb-region}}")], "name", "value"),
                      T("accessToken", "{{00 | META ADS | Token Id}}"), T("inheritEventName", "inherit"),
                      T("actionSource", "website"), T("pixelId", "{{00 | META ADS | Pixel Id}}"),
                      B("useHttpOnlyCookie", False), B("useOptimisticScenario", False),
                      B("enableMultipixelSetup", False), B("enableEventEnhancement", True)]})
    z.confere()


def confere_referencias(rotulo, nativas):
    """Toda {{variavel}} usada precisa existir entre as criadas ou as nativas."""
    nomes = {b["name"] for col, b in criados if col == "variables"} | nativas
    usadas = set(re.findall(r"\{\{(.+?)\}\}", str([b for _, b in criados])))
    falta = usadas - nomes
    print(f"referencias {rotulo}:", "ERRO, faltam " + str(sorted(falta)) if falta else f"OK ({len(usadas)} usadas)")
    sobra = {n for n in nomes - nativas - usadas}
    if sobra:
        print("  sem uso:", sorted(sobra))
    criados.clear()


web_id = None
if a.so != "server":
    print("== web")
    web_id = monta_web()
    if a.simular:
        confere_referencias("web", {"_event"})
if a.so != "web":
    print("== server")
    if not web_id:
        web_id = container(f"[WEB] - {a.cliente}", "web")[0]["publicId"]
    monta_server(web_id)
    if a.simular:
        confere_referencias("server", {"Client Name", "Event Name", "Visitor Region"})
