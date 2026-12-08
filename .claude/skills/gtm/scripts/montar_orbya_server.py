#!/usr/bin/env python3
"""Cria e monta o container server da Orbya, igual ao servidor da Agari que esta no ar
(GA4 client + proxy web, tag GA4 e Meta CAPI da Stape para todos os eventos). Nao publica."""
import sys
import time

sys.path.insert(0, ".")
sys.stdout.reconfigure(encoding="utf-8")
from googleapiclient.errors import HttpError  # noqa: E402
from gtmlib import service  # noqa: E402

ACC = "accounts/6436156501"
NOME = "[SERVER] - Orbya Tecnologia"
WEB_ID = "GTM-P5K5VMRT"
s = service()
CT = s.accounts().containers()
W = CT.workspaces()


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


def T(k, v):
    return {"type": "template", "key": k, "value": v}


def B(k, v):
    return {"type": "boolean", "key": k, "value": "true" if v else "false"}


cont = [c for c in ex(CT.list(parent=ACC)).get("container", []) if c["name"] == NOME]
c = cont[0] if cont else ex(CT.create(parent=ACC, body={"name": NOME, "usageContext": ["server"]}))
print("container", c["publicId"], c["path"])
WS = ex(W.list(parent=c["path"]))["workspace"][0]["path"]

existentes = {b["type"] for b in ex(W.built_in_variables().list(parent=WS)).get("builtInVariable", [])}
faltam = [b for b in ["clientName", "eventName", "visitorRegion"] if b not in existentes]
if faltam:
    ex(W.built_in_variables().create(parent=WS, type=faltam))
    print("built-ins:", faltam)

tpls = {t["name"]: t for t in ex(W.templates().list(parent=WS)).get("template", [])}
capi = tpls.get("Facebook Conversion API") or ex(W.templates().import_from_gallery(
    parent=WS, galleryOwner="stape-io", galleryRepository="facebook-tag", acknowledgePermissions=True))
g = capi.get("galleryReference", {}).get("galleryTemplateId")
CAPI = f"cvt_{g}" if g else f"cvt_{capi['containerId']}_{capi['templateId']}"
print("template CAPI:", capi["name"], CAPI)

vs = {v["name"] for v in ex(W.variables().list(parent=WS)).get("variable", [])}
for nome, tipo, params in [
    ("00 | META ADS | Pixel Id", "c", [T("value", "__META_PIXEL_ID__")]),
    ("00 | META ADS | Token Id", "c", [T("value", "__META_CAPI_ACCESS_TOKEN__")]),
    ("00 | GA4 Id", "c", [T("value", "__GA4_MEASUREMENT_ID__")]),
    *[(h, "rh", [T("headerName", h)]) for h in ["x-stape-user-id", "x-gclb-country", "x-gclb-region", "x-geo-city", "x-geo-postalcode"]],
]:
    if nome not in vs:
        ex(W.variables().create(parent=WS, body={"name": nome, "type": tipo, "parameter": params}))
        print("variavel:", nome)

cls = {x["name"] for x in ex(W.clients().list(parent=WS)).get("client", [])}
if "GA4" not in cls:
    ex(W.clients().create(parent=WS, body={"name": "GA4", "type": "gaaw_client", "parameter": [
        B("activateDefaultPaths", True), T("cookieManagement", "server"), T("cookieName", "FPID"),
        T("cookieDomain", "auto"), T("cookiePath", "/"), T("cookieMaxAgeInSec", "63072000")]}))
    print("client: GA4")
if "Proxy da web" not in cls:
    ex(W.clients().create(parent=WS, body={"name": "Proxy da web", "type": "gtm_client", "parameter": [
        B("activateResponseCompression", True), B("isPathMandatory", False), B("activateGeoResolution", True),
        {"type": "list", "key": "allowedContainerIds", "list": [{"type": "map", "map": [T("containerId", WEB_ID)]}]},
        T("region", "{{Visitor Region}}")]}))
    print("client: Proxy da web")

ts = {t["name"]: t for t in ex(W.triggers().list(parent=WS)).get("trigger", [])}


def trg(nome):
    if nome not in ts:
        ts[nome] = ex(W.triggers().create(parent=WS, body={"name": nome, "type": "always", "filter": [
            {"type": "contains", "parameter": [T("arg0", "{{Client Name}}"), T("arg1", "GA4")]},
            {"type": "matchRegex", "parameter": [T("arg0", "{{Event Name}}"), T("arg1", ".+")]}]}))
        print("acionador:", nome)
    return ts[nome]["triggerId"]


tmeta, tga4 = trg("Todos Eventos Meta"), trg("Todos os Eventos GA4")

tg = {t["name"] for t in ex(W.tags().list(parent=WS)).get("tag", [])}
if "GA4 Todos Os Eventos" not in tg:
    ex(W.tags().create(parent=WS, body={"name": "GA4 Todos Os Eventos", "type": "sgtmgaaw", "firingTriggerId": [tga4],
        "parameter": [B("redactVisitorIp", False), T("epToIncludeDropdown", "all"), T("upToIncludeDropdown", "all"),
                      T("measurementId", "{{00 | GA4 Id}}")]}))
    print("tag: GA4 Todos Os Eventos")
if "META ADS Todos Os Eventos" not in tg:
    ex(W.tags().create(parent=WS, body={"name": "META ADS Todos Os Eventos", "type": CAPI, "firingTriggerId": [tmeta],
        "parameter": [T("adStorageConsent", "optional"), T("logType", "debug"), B("generateFbp", True),
                      {"type": "list", "key": "userDataList", "list": [
                          {"type": "map", "map": [T("name", a), T("value", b)]} for a, b in [
                              ("external_id", "{{x-stape-user-id}}"), ("zp", "{{x-geo-postalcode}}"),
                              ("country", "{{x-gclb-country}}"), ("st", "{{x-gclb-region}}")]]},
                      T("accessToken", "{{00 | META ADS | Token Id}}"), T("inheritEventName", "inherit"),
                      T("actionSource", "website"), T("pixelId", "{{00 | META ADS | Pixel Id}}"),
                      B("useHttpOnlyCookie", False), B("useOptimisticScenario", False),
                      B("enableMultipixelSetup", False), B("enableEventEnhancement", True)]}))
    print("tag: META ADS Todos Os Eventos")

q = ex(W.quick_preview(path=WS))
print("compilacao:", "ERRO " + str(q.get("compilerError")) if q.get("compilerError") else "OK")
