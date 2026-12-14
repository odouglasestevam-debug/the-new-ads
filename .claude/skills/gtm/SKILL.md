---
name: gtm
description: Opera o Google Tag Manager dos clientes pela API oficial (Tag Manager API v2). Lista contas e containers, lê e audita tags, acionadores e variáveis, cria e edita no workspace, faz backup do container, cria versão e publica só com o ok do Douglas. Use quando o Douglas falar em "GTM", "Tag Manager", "container", "tag", "acionador", "trigger", "variável do GTM", "publica o GTM", "confere o rastreio no GTM", "audita o GTM do cliente X" ou pedir pra mexer no tracking de um site.
---

# GTM

Scripts em `.claude/skills/gtm/scripts/`. Credencial: `GTM_REFRESH_TOKEN` no `.env` da raiz, com o mesmo OAuth client do Google Ads (`GOOGLE_OAUTH_CLIENT_ID/SECRET`, projeto Cloud 700074366695). Token expirado ou revogado: `python oauth.py` (abre o navegador).

Rodar sempre de dentro de `scripts/`: `python gtm.py <comando>`.

## Cota baixa da API

A Tag Manager API aceita só cerca de 15 chamadas por minuto por usuário. Por isso:
- Container se acha pelo mapa local `containers.json` (`gtm.py find <texto>`), nunca varrendo as contas. Container novo que não aparece: `gtm.py refresh` (demora uns 3 min).
- Não rodar comandos em loop nem em paralelo. Um `list --type all` gasta ~4 chamadas.
- 429 (`rateLimitExceeded`): esperar 1 minuto e seguir, sem martelar.

## Comandos

| Comando | O que faz |
|---|---|
| `find agari` | Busca GTM-ID, path, conta e tipo (web/server) no mapa local |
| `workspaces --container GTM-X` | Lista workspaces |
| `list --container GTM-X [--type tags\|triggers\|variables\|builtins\|all]` | Resumo do workspace |
| `get --container GTM-X --type tags --id 12` | JSON completo de um item |
| `live --container GTM-X` | Resumo da versão publicada |
| `status --container GTM-X` | O que mudou no workspace e ainda não foi publicado |
| `backup --container GTM-X --out <pasta>` | Exporta workspace + versão publicada em JSON |
| `create --container GTM-X --type tags --json item.json` | Cria item no workspace |
| `update --container GTM-X --type tags --id 12 --json patch.json` | Mescla o patch no item atual e salva |
| `delete ... --confirm` | Remove item do workspace |
| `version --container GTM-X --name "..." --notes "..."` | Cria versão (não publica) |
| `publish --container GTM-X --version-id N --confirm` | Publica |

`--workspace` aceita ID ou nome; sem ele usa o Default Workspace.

## Regras

1. **Backup antes de qualquer escrita**: `backup --out clientes/<cliente>/gtm/` (o arquivo leva o GTM-ID e a data). Sem pasta do cliente, perguntar onde salvar.
2. **Escrever só no workspace.** Depois de editar, mostrar ao Douglas o `status` (o que mudou) e o que cada mudança faz.
3. **Publicar só com o ok explícito do Douglas**, depois de criar a versão com nome e notas claras do que mudou. `delete` também exige confirmação.
4. Antes de publicar, conferir `status` sem conflitos e lembrar o Douglas de testar no modo Visualização quando a mudança mexer em conversão.
5. Site nunca envia pra Meta direto: o código só alimenta o dataLayer e o GTM envia ([[site-nunca-envia-pra-meta]]). n8n só quando o Douglas disser.
6. Nomenclatura de evento e conversão segue `padrao-nomenclatura-conversao-site` (SITE_/LEAD_ e UTMs fixas).
7. Container de landing page nova: `python montar_landing.py --conta N --cliente "Nome" [--sem-email] [--ga4 ...] [--pixel ...] [--gads ... --gads-label ...] [--servidor ...]`. Monta web e server no padrão da Agari/Orbya, só no workspace; o que não tem ID nasce pausado. `--simular` confere sem chamar a API. A conta do GTM precisa existir (a API não cria conta). Os JSONs de `trackeamento/gtm/` são o padrão antigo (o server deles deixa o `Lead` de fora).
8. Container server (sGTM, ex. Stape) também é lido pela API, mas o que roda no servidor depende do host. Mudança lá exige conferir o envio no host.
9. Tag que referencia ID de conversão ou pixel: conferir o ID contra a conta real (Google Ads/Meta) antes de dar como certo. Placeholder não substituído (ex. `__GOOGLE_ADS_AW_ID__`) é erro.

## Formato dos JSONs de create/update

Corpo no formato da API (`Tag`, `Trigger`, `Variable`). Para ver um exemplo de formato, usar `get` num item parecido do mesmo container. Em `update`, mandar só os campos que mudam (o script busca o item atual, mescla e envia com o fingerprint).
