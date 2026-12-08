#!/usr/bin/env python3
"""Monta o container web da Orbya (GTM-P5K5VMRT) a partir do template de landing page da agencia,
adaptado ao site da Orbya: dados do lead no dataLayer (evento Lead), event_id vindo do site.
Escreve so no Default Workspace. Nao publica. Idempotente por nome (pula o que ja existe)."""
import sys
import time

sys.path.insert(0, ".")
sys.stdout.reconfigure(encoding="utf-8")
from googleapiclient.errors import HttpError  # noqa: E402
from gtmlib import service  # noqa: E402

C = "accounts/6436156501/containers/326738451"
s = service()
W = s.accounts().containers().workspaces()


def ex(req):
    for n in range(6):
        try:
            r = req.execute()
            time.sleep(4.2)
            return r
        except HttpError as e:
            if e.resp.status != 429:
                raise
            time.sleep(30 * (n + 1))


WS = [w for w in ex(W.list(parent=C))["workspace"]][0]["path"]
print("workspace", WS)


def T(k, v):
    return {"type": "template", "key": k, "value": v}


def B(k, v):
    return {"type": "boolean", "key": k, "value": "true" if v else "false"}


def LST(k, pares, kn="parameter", vn="parameterValue"):
    return {"type": "list", "key": k, "list": [{"type": "map", "map": [T(kn, a), T(vn, b)]} for a, b in pares]}


# ---------- built-ins ----------
existentes = {b["type"] for b in ex(W.built_in_variables().list(parent=WS)).get("builtInVariable", [])}
faltam = [b for b in ["pageUrl", "pageHostname", "pagePath", "referrer", "event"] if b not in existentes]
if faltam:
    ex(W.built_in_variables().create(parent=WS, type=faltam))
    print("built-ins ativadas:", faltam)

# ---------- templates da galeria ----------
tpls = {t["name"]: t for t in ex(W.templates().list(parent=WS)).get("template", [])}


def galeria(nome, owner, repo):
    if nome in tpls:
        return tpls[nome]
    t = ex(W.templates().import_from_gallery(parent=WS, galleryOwner=owner, galleryRepository=repo,
                                               acknowledgePermissions=True))
    print("template importado:", t["name"], t.get("templateId"))
    tpls[nome] = t
    return t


meta_tpl = galeria("Meta Pixel", "facebook", "GoogleTagManager-WebTemplate-For-FacebookPixel")
evid_tpl = galeria("Event Id", "mbaersch", "event-id")


def tipo(t):
    g = t.get("galleryReference", {}).get("galleryTemplateId")
    return f"cvt_{g}" if g else f"cvt_{t['containerId']}_{t['templateId']}"


META, EVID = tipo(meta_tpl), tipo(evid_tpl)
print("tipos:", META, EVID)

# ---------- variaveis ----------
vars_exist = {v["name"]: v for v in ex(W.variables().list(parent=WS)).get("variable", [])}


def var(nome, tipo_, params):
    if nome in vars_exist:
        return
    vars_exist[nome] = ex(W.variables().create(parent=WS, body={"name": nome, "type": tipo_, "parameter": params}))
    print("variavel:", nome)


def const(nome, valor):
    var(nome, "c", [T("value", valor)])


def dlv(nome, chave):
    var(nome, "v", [{"type": "integer", "key": "dataLayerVersion", "value": "2"}, B("setDefaultValue", False), T("name", chave)])


const("00 | id-ga4", "__GA4_MEASUREMENT_ID__")
const("00 | id-meta ads", "__META_PIXEL_ID__")
const("00 | id-google ads", "__GOOGLE_ADS_CONVERSION_ID__")
const("00 | id-google ads-lead", "__GOOGLE_ADS_LABEL_LEAD__")
const("00 | api-transport_url", "__SERVER_URL__")
for campo in ["event_id", "nome", "email", "telefone", "form_id", "cta_origem", "pagina"]:
    dlv(f"dlv - {campo}", campo)
var("cookie-ga", "k", [B("decodeCookie", False), T("name", "_ga")])
var("api-event_id", EVID, [B("useCustomEventCounter", False)])
var("lead - event_id", "jsm", [T("javascript",
    "function () {\n  // event_id do site (mesmo valor do webhook); sem ele, o gerado pelo GTM\n"
    "  return {{dlv - event_id}} || {{api-event_id}};\n}")])
var("lead - primeiro nome", "jsm", [T("javascript",
    "function () {\n  var n = ({{dlv - nome}} || '').trim().toLowerCase().split(/\\s+/);\n  return n[0] || undefined;\n}")])
var("lead - sobrenome", "jsm", [T("javascript",
    "function () {\n  var n = ({{dlv - nome}} || '').trim().toLowerCase().split(/\\s+/);\n  return n.length > 1 ? n[n.length - 1] : undefined;\n}")])
var("lead - email", "jsm", [T("javascript",
    "function () {\n  var e = ({{dlv - email}} || '').trim().toLowerCase();\n  return e || undefined;\n}")])
var("lead - telefone e164", "jsm", [T("javascript",
    "function () {\n  // o site manda 55 + DDD + numero, so digitos\n  var t = String({{dlv - telefone}} || '').replace(/\\D/g, '');\n  return t ? '+' + t : undefined;\n}")])
var("lead - telefone digitos", "jsm", [T("javascript",
    "function () {\n  var t = String({{dlv - telefone}} || '').replace(/\\D/g, '');\n  return t || undefined;\n}")])
var("user_data - google", "awec", [T("mode", "MANUAL"), T("email", "{{lead - email}}"), T("phone_number", "{{lead - telefone e164}}")])  # nome exige pais e CEP no Google; fica so e-mail e telefone

# ---------- acionadores ----------
trg_exist = {t["name"]: t for t in ex(W.triggers().list(parent=WS)).get("trigger", [])}


def ce(nome, evento):
    if nome not in trg_exist:
        trg_exist[nome] = ex(W.triggers().create(parent=WS, body={
            "name": nome, "type": "customEvent",
            "customEventFilter": [{"type": "equals", "parameter": [T("arg0", "{{_event}}"), T("arg1", evento)]}]}))
        print("acionador:", nome)
    return trg_exist[nome]["triggerId"]


LEAD = ce("CE | Lead", "Lead")
INICIO = ce("CE | IniciouFormulario", "IniciouFormulario")
ALL = "2147479553"       # All Pages
INIT = "2147479573"      # Initialization - All Pages

# ---------- tags ----------
tag_exist = {t["name"]: t for t in ex(W.tags().list(parent=WS)).get("tag", [])}


def tag(nome, tipo_, params, gatilho, pausada=False):
    if nome in tag_exist:
        return
    tag_exist[nome] = ex(W.tags().create(parent=WS, body={
        "name": nome, "type": tipo_, "parameter": params, "firingTriggerId": [gatilho], "tagFiringOption": "oncePerEvent", "paused": pausada}))
    print("tag:", nome)


def meta(evento, matching, gatilho, nome):
    tag(nome, META, [
        T("pixelId", "{{00 | id-meta ads}}"), T("eventName", "standard"), T("standardEventName", evento),
        T("eventId", "{{lead - event_id}}" if evento == "Lead" else "{{api-event_id}}"),
        B("advancedMatching", bool(matching)), B("consent", True), B("disableAutoConfig", False),
        B("disablePushState", False), B("enhancedEcommerce", False), B("useGA4Ecommerce", False),
        B("objectPropertiesFromVariable", False), B("dpoLDU", False),
        *([{"type": "list", "key": "advancedMatchingList", "list": [
            {"type": "map", "map": [T("name", a), T("value", b)]} for a, b in matching]}] if matching else []),
    ], gatilho)


MATCH = [("fn", "{{lead - primeiro nome}}"), ("ln", "{{lead - sobrenome}}"), ("em", "{{lead - email}}"),
         ("ph", "{{lead - telefone digitos}}"), ("external_id", "{{cookie-ga}}")]

# GA4
tag("[GA4] 1 | Tag do Google", "googtag", [T("tagId", "{{00 | id-ga4}}"),
    LST("configSettingsTable", [("send_page_view", "true")])], INIT)
tag("[GA4] 2 | form_start", "gaawe", [T("eventName", "form_start"), T("measurementIdOverride", "{{00 | id-ga4}}"),
    B("sendEcommerceData", False), LST("eventSettingsTable", [("form_id", "{{dlv - form_id}}"), ("cta_origem", "{{dlv - cta_origem}}")])], INICIO)
tag("[GA4] 3 | generate_lead", "gaawe", [T("eventName", "generate_lead"), T("measurementIdOverride", "{{00 | id-ga4}}"),
    B("sendEcommerceData", False), LST("eventSettingsTable", [("form_id", "{{dlv - form_id}}"), ("cta_origem", "{{dlv - cta_origem}}"),
                                                               ("event_id", "{{lead - event_id}}")])], LEAD)
# Meta (pixel)
meta("PageView", [("external_id", "{{cookie-ga}}")], ALL, "[Meta Ads] 1 | PageView")
meta("Lead", MATCH, LEAD, "[Meta Ads] 2 | Lead")
# Google Ads
tag("[Google Ads] 0 | Vinculador de conversões", "gclidw", [B("enableCrossDomain", False), B("enableUrlPassthrough", False),
    B("enableCookieOverrides", False)], ALL)
tag("[Google Ads] 1 | Remarketing", "sp", [T("conversionId", "{{00 | id-google ads}}"), B("enableConversionLinker", True),
    B("enableDynamicRemarketing", False), T("conversionCookiePrefix", "_gcl"), T("customParamsFormat", "NONE"), B("rdp", False)], ALL)
tag("[Google Ads] 2 | Lead", "awct", [T("conversionId", "{{00 | id-google ads}}"), T("conversionLabel", "{{00 | id-google ads-lead}}"),
    T("orderId", "{{lead - event_id}}"), B("enableConversionLinker", True), T("conversionCookiePrefix", "_gcl"),
    B("enableEnhancedConversion", True), T("cssProvidedEnhancedConversionValue", "{{user_data - google}}"),
    B("enableNewCustomerReporting", False), B("enableProductReporting", False), B("enableShippingData", False), B("rdp", False)], LEAD)
# API (GA4 -> servidor da Stape -> Meta CAPI). So funciona depois que o servidor existir.
API_BASE = [("transport_url", "{{00 | api-transport_url}}"), ("first_party_collection", "true")]
tag("[API] 1 | PageView", "gaawe", [T("eventName", "page_view"), T("measurementIdOverride", "{{00 | id-ga4}}"),
    B("sendEcommerceData", False), LST("eventSettingsTable", API_BASE + [("event_id", "{{api-event_id}}")])], ALL, pausada=True)
tag("[API] 2 | Lead", "gaawe", [T("eventName", "Lead"), T("measurementIdOverride", "{{00 | id-ga4}}"),
    B("sendEcommerceData", False), LST("eventSettingsTable", API_BASE + [
        ("event_id", "{{lead - event_id}}"), ("user_data.email_address", "{{lead - email}}"),
        ("user_data.phone_number", "{{lead - telefone e164}}"), ("user_data.address.first_name", "{{lead - primeiro nome}}"),
        ("user_data.address.last_name", "{{lead - sobrenome}}"), ("form_id", "{{dlv - form_id}}")])], LEAD, pausada=True)

q = ex(W.quick_preview(path=WS))
print("compilacao:", "ERRO " + str(q.get("compilerError")) if q.get("compilerError") else "OK")
