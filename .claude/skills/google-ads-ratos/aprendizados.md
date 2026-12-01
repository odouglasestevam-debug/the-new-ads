# Aprendizados — Google Ads Ratos

Regras aprendidas durante o uso. O Claude DEVE ler este arquivo antes de criar qualquer objeto.

---

## API v23 (SDK 30.0.0) — campos obrigatórios para criar campanha

- `contains_eu_political_advertising` é **enum** (não boolean). Usar valor `3` (DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING)
- `maximize_clicks` não funciona como atributo direto. Usar `manual_cpc.enhanced_cpc_enabled = False` como fallback
- Budget name deve ser único. Script agora usa timestamp no nome pra evitar colisão com budgets órfãos
- Descriptions do RSA: máximo 90 caracteres. Headlines: máximo 30 caracteres

## GAQL keyword_view / ad_group_criterion mistura negativas e positivas

**CRÍTICO — incidente real na conta Entretec (2026-08-04):** consultas em `keyword_view` ou `ad_group_criterion` sem filtrar `ad_group_criterion.negative = false` retornam negativas e positivas juntas, sem aviso. Isso causou a interpretação errada de 759 negativas de grupo de anúncios (termos como "poki", "8 ball pool") como "keywords exact duplicadas entre campanhas", resultando na exclusão em massa das negativas de uma campanha ativa (JOGOS_NORMAL), expondo-a a tráfego irrelevante até a restauração.

- SEMPRE incluir `AND ad_group_criterion.negative = false` (ou `= true` se a intenção é negativas) em qualquer GAQL sobre keywords antes de analisar ou agir.
- Antes de deletar em massa (>50 objetos) qualquer criterion, confirmar com uma query focada em 1 objeto (campos `negative`, `type`, `system_serving_status`) e mostrar amostra ao usuário antes de executar.
- Contagem de "keywords" muito alta num único ad group, ou termos semanticamente desconectados do produto, é sinal de alerta de que pode ser lista de negativas — parar e verificar antes de agir.

## Campanha ativada sem segmentação geográfica roda para o mundo inteiro

**Incidente real na conta Entretec (2026-09-09):** a campanha `SEARCH_AGOSTO_26_CONQUISTA_CONCORRENTES_SP` estava pausada há semanas (grupo e anúncios também pausados). Ao ativar tudo e trocar a estratégia para parcela de impressão desejada, ela passaria a comprar impressão sem nenhum limite geográfico: tinha zero critério de LOCATION e zero de LANGUAGE, enquanto as outras nove campanhas ativas miravam Estado de São Paulo (`geoTargetConstants/20106`). O sufixo `_SP` no nome dava a falsa impressão de que estava segmentada.

- ANTES de ativar qualquer campanha, e SEMPRE ao criar uma nova, contar os critérios de LOCATION por campanha (`FROM campaign_criterion WHERE campaign.status = 'ENABLED'`). Zero critérios significa alcance global, e o Google não emite aviso nenhum.
- Se faltar, herdar a segmentação das demais campanhas ativas quando todas usarem a mesma, aplicar e avisar o usuário. Se divergirem, perguntar em vez de adivinhar.
- Vale o mesmo para LANGUAGE (`languageConstants/1014` = português).
- Nome de campanha não é fonte de verdade sobre segmentação. Conferir sempre no critério.

## Keyword Planner exige developer token com acesso basic ou standard

O token atual da agência está com **explorer access**, que bloqueia `KeywordPlanIdeaService`. Qualquer chamada de `keyword_planner.py` retorna `DEVELOPER_TOKEN_NOT_APPROVED` ("This method is not allowed for use with explorer access"). Leitura e escrita normais (GAQL, mutates de campanha, orçamento, keywords, anúncios) funcionam sem problema.

- Não prometer pesquisa de volume de busca antes de checar. Como alternativa, usar os dados reais da própria conta: `search_term_view` com filtro `LIKE '%termo%'` dá volume, CPC real e conversões do que a conta já captura, que costuma ser mais confiável que a estimativa do Planner.
- Para liberar, é preciso solicitar basic access no API Center do MCC.

## Refresh token: expiração e "Scope has changed"

**Incidente (2026-09-22):** o refresh token gerado em 03/09 expirou por volta de 10/09 (`invalid_grant: Token has been expired or revoked`). O app OAuth estava em modo Teste quando o token foi emitido, e token emitido em modo Teste morre em 7 dias mesmo que o app seja publicado depois. Com o app em produção, o token não tem prazo: só cai com troca de senha, revogação manual ou 6 meses sem uso.

- O mesmo OAuth client (`700074366695-...`) autoriza também o Google Calendar (`ferramentas/agendamento-calendar/`). Com `include_granted_scopes=true`, o Google devolve `adwords` + `calendar` juntos e o oauthlib aborta com `Warning: Scope has changed`. Por isso `setup.py` define `OAUTHLIB_RELAX_TOKEN_SCOPE=1`, igual ao `oauth_calendar.py`. Não remover.
- Pra diagnosticar token morto sem adivinhar: testar o refresh do token do Calendar (mesmo client e conta). Se ele funciona e o do Ads não, o client e a conta estão saudáveis e o problema é só a data de emissão do token do Ads.
- O `setup.py oauth` precisa rodar no PowerShell de dentro da pasta do projeto, não com `!` (isso só funciona no chat do Claude Code).

## Campanha nova herda as metas de conversão padrão da conta

**Incidente real na Entretec (2026-09-22):** campanhas criadas via API (`create.py campaign`) herdam as metas padrão da conta. Na Entretec isso inclui "Envio de formulário de lead", e o formulário do site dispara três tags ao mesmo tempo (Douglas Tracker, "Enviar formulário de lead (novo)" e GA4 generate_lead). A campanha de marca contou cada lead três vezes (12 conversões para 4 leads), enquanto as nove campanhas antigas estavam configuradas para usar só Contato/Site e nunca duplicaram.

- Ao criar campanha, SEMPRE comparar `campaign_conversion_goal` (biddable=TRUE) da campanha nova com as campanhas antigas da mesma conta e igualar. Na Entretec: só `CONTACT / WEBSITE`.
- Ajuste via `CampaignConversionGoalService`, campo `biddable`, no resource `customers/{cid}/campaignConversionGoals/{campaign_id}~{CATEGORIA}~{ORIGEM}`.
- Sinal de alerta: a mesma quantidade de conversões aparecendo em ações diferentes na mesma campanha (ex: 4 / 4 / 4) é quase sempre contagem múltipla do mesmo evento.
- A planilha do cliente bater com o total da conta NÃO descarta o problema: 8 conversões a mais em mais de 1.000 mexem menos de 1% no CPA agregado. Checar por campanha.

## create.py rsa usa barra vertical como separador

O subcomando `rsa` separa títulos e descrições por `|`. Um título com barra vertical ("Entretec | Site Oficial") vira dois títulos e empurra o último da lista pra fora do limite de 15, sem erro nenhum. Não usar `|` em texto de anúncio. Para anúncio com fixação de posição ou texto mais complexo, montar direto pelo SDK (`AdGroupAdService`, `AdTextAsset` com `pinned_field`) e validar tamanho, duplicidade e travessão antes de enviar.

## Modelo de rastreamento na conta quebra sitelink com âncora (#)

**Caso real na Agari (2026-12-01):** o padrão de UTM da agência é um modelo de rastreamento na conta (`{lpurl}?utm_source={_origem}&...`, igual ao da Entretec). Com sitelink de URL final `https://site.com.br#bar`, o `{lpurl}?utm...` gera `...#bar?utm_source=...`: a página não lê as UTMs (`location.search` vem vazio) e a rolagem até a âncora quebra. O Google orienta pôr os parâmetros na própria URL final, antes do `#` ([ajuda ValueTrack](https://support.google.com/google-ads/answer/6305348)).

- Sitelink com `#`: URL final `https://site.com.br/?{ignore}utm_source=...&utm_term={keyword}&ad_id={creative}#ancora` e `tracking_url_template = "{lpurl}"` no próprio asset, pra o modelo da conta não colar as UTMs de novo.
- Asset de sitelink aceita update de `final_urls` e `tracking_url_template` via `AssetService` (volta pra revisão).
- Sitelink pra wa.me é reprovado (DESTINATION_MISMATCH), porque o domínio é diferente do anúncio.
