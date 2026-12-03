# Aprendizados — Meta Ads Ratos

Regras aprendidas durante o uso. O Claude DEVE ler este arquivo antes de criar qualquer objeto.

---

### 2026-04-03 — Sempre incluir CTA no criativo
**Regra:** Ao criar criativos (create.py creative), SEMPRE incluir call_to_action_type. Padrão: LEARN_MORE pra tráfego, SIGN_UP pra leads, SHOP_NOW pra vendas. Nunca criar criativo sem CTA.
**Contexto:** Criou carrossel sem botão de CTA. Usuário teve que corrigir manualmente.

### 2026-04-03 — Carrossel Instagram: multi_share_end_card=false
**Regra:** Em campanhas de visita ao perfil Instagram, SEMPRE usar multi_share_end_card=false e multi_share_optimized=false no criativo.
**Contexto:** Cartão "Ver mais" sem URL quebrou o anúncio em 10 posicionamentos. O end_card exige uma URL de destino que não existe em campanhas de perfil.

### 2026-04-03 — Sempre passar instagram_user_id no criativo
**Regra:** Ao criar criativos pra Instagram, SEMPRE usar --instagram-user-id com o ID da conta Instagram do cliente (do contas.yaml).
**Contexto:** Sem instagram_user_id, o ad não publica no Instagram. Erro: "Seu anúncio deve ser associado a uma conta do Instagram."

### 2026-09-03 — create.py campaign sem --bid-strategy quebra qualquer ad set depois
**Regra:** Ao criar campanha (create.py campaign) sem passar --bid-strategy explicitamente, o script/API assume LOWEST_COST_WITH_BID_CAP sem nenhum valor de lance definido, o que quebra a criação de QUALQUER ad set depois com erro genérico "Invalid parameter" (code 100, subcode 1815857) — sem pista nenhuma de que o problema é bid_strategy. SEMPRE passar `--bid-strategy LOWEST_COST_WITHOUT_CAP` explicitamente ao criar campanha (é o que as campanhas de sucesso da Agari usavam), ou conferir com `read.py campaign --fields bid_strategy` antes de criar o primeiro ad set se o erro "Invalid parameter" aparecer sem explicação.
**Contexto:** Bloqueou a criação de 3 campanhas novas da Agari Drinks até isolar por eliminação (testei geo, targeting, optimization_goal, destination_type — nenhum era o problema; era a campanha em si).

### 2026-09-03 — Instagram no ad set exige vínculo na Conta de Anúncio, não só na Página
**Regra:** `instagram_positions` no targeting só funciona (sem erro genérico "Invalid parameter") se a conta do Instagram estiver atribuída à Conta de Anúncio em Configurações do Negócio > Contas > Instagram — o vínculo Instagram×Página sozinho não é suficiente e não aparece em `page.instagram_business_account`. Checar com `AdAccount.get_instagram_accounts()` antes de assumir que não tem IG vinculado. Depois de vinculado, sempre passar `--instagram-user-id` no create.py creative (já era regra, mas sem o vínculo na conta de anúncio o ID nem aparece pra usar).
**Contexto:** Bloqueou posicionamentos de Instagram nas 3 campanhas novas da Agari até o Douglas atribuir o Instagram à conta de anúncio especificamente.

### 2026-09-03 — instagram_positions "explore" e "story" quebram combinado com outros
**Regra:** No targeting de ad set, `instagram_positions: ["explore"]` sozinho já dá erro (subcode 2490589) — parece placement descontinuado/incompatível com OFFSITE_CONVERSIONS. `"story"` funciona sozinho mas quebra ao combinar com `"reels"` ou `"stream"` nesta conta/versão de API. Combinação estável testada: `["stream","reels"]`. Se precisar de Stories do Instagram, testar isolado antes de assumir que pode somar às outras posições.
**Contexto:** Vários ciclos de tentativa e erro pra montar o targeting das campanhas da Agari — isolar posição por posição economiza tempo da próxima vez.

### 2026-04-03 — Desligar format options em carrosséis
**Regra:** Ao criar ads de carrossel, SEMPRE passar --degrees-of-freedom-spec com OPT_OUT pra carousel_to_video, image_touchups e standard_enhancements.
**Contexto:** "Blocos de coleção" e "mídia única" distorcem o carrossel sequencial. Desligar pra manter ordem dos slides.

### 2026-09-12 — Evento LEAD não existe sob o objetivo Vendas
**Regra:** Se a meta de desempenho for o evento `LEAD` (promoted_object com `custom_event_type: LEAD`), a campanha PRECISA ser `OUTCOME_LEADS`. Com `OUTCOME_SALES` a API recusa o ad set com "Invalid parameter" code 100 subcode 2446814, e a mensagem real só aparece em `error_user_msg`: "Este evento de conversão não está disponível com o objetivo selecionado". Objetivo não é editável depois de criado, então a campanha inteira precisa ser refeita. Conferir a dupla objetivo × evento ANTES de criar a campanha.
**Contexto:** Campanha multinicho da Funil Shark foi criada como OUTCOME_SALES e teve que ser apagada e refeita como OUTCOME_LEADS.

### 2026-09-12 — instagram_actor_id dentro de object_story_spec foi descontinuado
**Regra:** Na v21 a API recusa `instagram_actor_id` dentro do `object_story_spec` com "(#100) Param instagram_actor_id must be a valid Instagram account id", mesmo passando o ID correto vindo de `act_X/instagram_accounts` ou de `page.instagram_business_account`. O campo certo agora é `instagram_user_id` **no nível de cima do adcreative**, com o mesmo ID. Criativo sem Instagram também é aceito, mas aí a entrega no Instagram fica por conta do vínculo da página.
**Contexto:** As 13 criações da campanha multinicho falharam em bloco até isolar o campo testando as duas variantes numa peça descartável.

### 2026-09-12 — Opt-out de "anúncios com vários anunciantes" não está exposto na API
**Regra:** Não existe campo para desativar multi-advertiser ads em adset, ad ou adcreative na v21 (testado por introspecção com `?metadata=1`: nenhum campo com "multi", "contextual" ou "enroll"). É ajuste manual no Gerenciador. Avisar o usuário em vez de prometer via API.
**Contexto:** Douglas pediu para desativar na criação da campanha multinicho da Funil Shark.

### 2026-09-14 — Formato flexível do gerenciador não tem equivalente via API para imagem estática
**Regra:** `asset_feed_spec` com `ad_formats: ["AUTOMATIC_FORMAT"]` cria o criativo, mas o anúncio é tratado como criativo dinâmico e só entra em conjunto com `is_dynamic_creative=true`, que aceita UM anúncio por conjunto ("Anúncios de criativos dinâmicos só podem ser criados em conjuntos de anúncios de criativos dinâmicos"). Com `optimization_type: FORMAT_AUTOMATION` exige pelo menos dois entre COLLECTION, CAROUSEL e SINGLE_VIDEO. Ou seja: agrupar imagens por nicho via API obriga a um conjunto por grupo, o que divide a fase de aprendizado. Para vários anúncios flexíveis num conjunto só, criar na mão pelo gerenciador. Não confundir número de anúncios com pulverização: verba e aprendizado vivem no conjunto.
**Contexto:** Tentativa de três anúncios flexíveis por nicho num conjunto único da campanha de CompleteRegistration da Funil Shark; o Douglas optou por 13 anúncios de imagem num conjunto.

### 2026-09-14 — CompleteRegistration é aceito sob OUTCOME_SALES
**Regra:** Diferente do LEAD, `custom_event_type: COMPLETE_REGISTRATION` funciona como meta de desempenho em campanha de Vendas. Criativos podem ser reaproveitados entre anúncios de campanhas diferentes pelo `creative_id`: as macros das url_tags resolvem por anúncio.
**Contexto:** Campanha de Vendas da Funil Shark montada reaproveitando os 13 criativos da campanha de Lead.

### 2026-09-23 — Campanha nova exige is_adset_budget_sharing_enabled
**Regra:** Criar campanha na v25 sem `is_adset_budget_sharing_enabled` retorna "Invalid parameter" code 100 subcode 4834011, e a mensagem real só aparece em `error_user_title`. Passar `False` para orçamento estrito no conjunto (ABO) ou `True` para deixar os conjuntos dividirem 20%. Além disso, `bid_strategy` no nível da campanha exige orçamento no nível da campanha (subcode 1885737): ou define `daily_budget` na campanha, ou joga orçamento e bid_strategy para o conjunto.
**Contexto:** Criação da campanha de Londrina/Ibiporã do Grupo Confiança travou duas vezes seguidas; o `create.py campaign` não expõe o campo, precisou ir pelo SDK direto.

### 2026-09-23 — Janela de atribuição de 7 dias não é mais aceita em CONVERSATIONS
**Regra:** Ad set com `optimization_goal: CONVERSATIONS` e `destination_type: WHATSAPP` só aceita `attribution_spec` com `window_days: 1` (subcode 1885423 se mandar 7). Conjuntos antigos com 7 dias continuam rodando, então campanha nova e campanha velha do mesmo cliente reportam em janelas diferentes: avisar antes de comparar número de conversa entre elas.
**Contexto:** Conjunto novo do Grupo Confiança recusado ao copiar o `attribution_spec` do conjunto de maio, que tem 7 dias.

### 2026-09-23 — location_types home+recent é sobrescrito com frequently_in
**Regra:** Em ad set de WhatsApp com `advantage_audience: 1`, a API aceita `location_types: ["home","recent"]` mas devolve `["frequently_in","home","recent"]`, tanto na criação quanto num update posterior. Não insistir via API: se o cliente exigir só morador e visitante recente, o ajuste é manual no Gerenciador.
**Contexto:** Conjunto de Londrina/Ibiporã do Grupo Confiança, onde o padrão da conta era home+recent.

### 2026-09-24 — standard_enhancements no degrees_of_freedom_spec foi descontinuado
**Regra:** Passar `standard_enhancements` dentro de `creative_features_spec` ao criar adcreative retorna "Invalid parameter" code 100 subcode 3858504, com o motivo real só em `error_user_title` ("O criativo não deve incluir aprimoramentos padrão"). Declarar os recursos individualmente (`image_touchups`, `image_templates`, `image_animation`, `image_brightness_and_contrast`, `text_optimizations`, `enhance_cta`, `advantage_plus_creative`) e nunca o guarda-chuva `standard_enhancements`. Criativos antigos da conta ainda mostram o campo na leitura, então não serve de template pra criação.
**Contexto:** Os 3 criativos de jaqueta da Fátima Esportes falharam em bloco na primeira tentativa; o campo tinha sido copiado de um criativo existente da própria conta. Repetiu em 26/11/2026 (Fátima Criança): mesmo criativo feito pela API em 25/11 devolve `standard_enhancements` e `standard_enhancements_catalog` na leitura. Ao copiar o spec, filtrar as chaves que começam com `standard_enhancements`. Vídeo local: `AdAccount.create_ad_video(params={"filepath": ...})` falha com code 390/1363030 (manda o caminho, não o arquivo); usar `AdVideo()` + `filepath` + `remote_create()`.

### 2026-09-24 — Nome de conjunto não prova targeting, sempre conferir custom_audiences
**Regra:** Antes de recomendar qualquer coisa baseada em "público quente x público frio", ler o targeting real do conjunto e checar `custom_audiences` e `excluded_custom_audiences` explicitamente (`AdSet.api_get(fields=["targeting"])`). Nome de conjunto é rótulo, não configuração.
**Contexto:** Fátima Esportes tinha dois conjuntos, "00_AUTO_ENVOLVIMENTO" e "00_AUTO_ABERTO", com targeting idêntico e nenhum público personalizado em nenhum dos dois. Rodaram 2 meses competindo entre si pelas mesmas pessoas.

### 2026-10-02 — Público de envolvimento: uma origem por regra, e "seguidores da página" sempre sozinho
**Regra:** Uma regra de público de envolvimento aceita um único tipo de origem (`ig_business` OU `page`), senão volta subcode 1870028 "Muitos tipos de origem de eventos". E `page_liked` (quem segue a página hoje) não combina com nenhum outro evento de página (code 2654). Criar públicos separados (IG, FB envolvimento, FB seguidores) e somar no `custom_audiences` do conjunto. Origem do Instagram é o ID novo (17841...); o ID legado do Instagram está descontinuado (code 36106). Seguidores do Instagram não existem como público: o mais próximo é `ig_business_profile_all`.
**Contexto:** Público quente da Fátima Criança, onde o Douglas pediu envolvimento mais seguidores.

### 2026-10-02 — Conta nova exige aceitar os termos de público personalizado antes de lista e site
**Regra:** Em conta de anúncio nova, criar público de visitantes do site (code 2663) ou usar lista de clientes num conjunto (subcode 1870090) falha até alguém aceitar os termos em `https://business.facebook.com/ads/manage/customaudiences/tos/?act=<ID>`. Público de envolvimento passa sem isso. Aceite é manual no navegador, pedir ao usuário logo no início. **O aceite é por pessoa, não por conta:** precisa ser feito logado no perfil dono do token (o do Pedro Henrique, ppestevammachado), nos dois links: `business.facebook.com/ads/manage/customaudiences/tos/?act=<ID>` (lista de clientes) e `facebook.com/customaudiences/app/tos/?act=<ID>` (público criado via API). O Douglas aceitar no perfil dele não libera a API.
**Contexto:** Conta CA01 da Fátima Criança, criada no mesmo dia.

### 2026-10-02 — Número de WhatsApp no promoted_object recusado, testar com validate_only
**Regra:** `promoted_object.whatsapp_phone_number` voltou "This WhatsApp phone number is not linked to your account" (subcode 1487246) para os dois números da loja, em qualquer formato. Sem o campo, o conjunto usa o WhatsApp padrão da página, que a API não mostra qual é. Para testar sem criar nada, mandar `execution_options=["validate_only"]` no POST do conjunto. Quando o cliente tem dois números na mesma página, a escolha do número por campanha fica para o Gerenciador.
**Contexto:** Fátima Criança com loja de rua e Nações Shopping, cada uma com o próprio WhatsApp.

### 2026-10-02 — frequently_in volta mesmo com advantage_audience 0
**Regra:** Complementa a regra de 23/09: mesmo com `advantage_audience: 0`, conjunto de WhatsApp ou de site criado com `location_types: ["home","recent"]` retorna `["frequently_in","home","recent"]`. Se o cliente exigir só morador e visitante recente, ajustar no Gerenciador.
**Contexto:** Os 6 conjuntos da Fátima Criança.

### 2026-10-02 — Anúncio de publicação existente do Instagram precisa de instagram_basic no token
**Regra:** `GET /{ig-user-id}/media` volta "(#10) Application does not have permission" porque o token não tem `instagram_basic` (tem ads_management, ads_read, business_management, pages_read_engagement, pages_show_list). Sem o ID da mídia não dá pra montar `source_instagram_media_id`, então anúncio com post existente do Instagram fica com o usuário no Gerenciador. Curtidas e legenda dá pra ver pelo link público (WebFetch) para escolher os melhores posts.
**Contexto:** 5 links de reels da Fátima Criança para as campanhas de WhatsApp.

### 2026-10-02 — Sem instagram_basic, o ID do post sai de um criativo feito no Gerenciador
**Regra:** Quando o usuário cria pelo menos um anúncio com "Usar publicação existente" no Gerenciador, o criativo dele traz `source_instagram_media_id` (o post orgânico; o `effective_instagram_media_id` é a cópia de anúncio). Com esse ID dá pra criar criativo novo via API para outro objetivo, sem `instagram_basic`: `object_id` (página), `instagram_user_id`, `source_instagram_media_id`, `call_to_action` {SHOP_NOW, link} e `url_tags`. Para replicar o mesmo anúncio em outros conjuntos do mesmo objetivo, basta criar o ad com o `creative_id` existente. Anúncio publicado só aparece na API depois de clicar em Publicar; rascunho do Gerenciador não aparece.
**Contexto:** Fátima Criança: 5 reels subidos à mão num conjunto de WhatsApp, replicados nos outros 3 conjuntos e transformados em anúncio de site na campanha de vendas.

### 2026-10-26 — Campanha de formulário (lead ads) exige termos de leadgen aceitos pelo dono do token
**Regra:** Criar ou duplicar conjunto com `optimization_goal: LEAD_GENERATION` / `destination_type: ON_AD` retorna "Invalid parameter" code 100 subcode 1815089 ("Os Termos de Serviço não foram aceitos") até o perfil dono do token (PH Machado) aceitar os termos de Geração de Cadastros (conferir com `GET /<PAGE_ID>?fields=leadgen_tos_accepted` usando o token da página). O link com `?page_id=` não abriu pro Douglas; usar `https://www.facebook.com/ads/leadgen/tos` ou `https://business.facebook.com/ads/leadgen/tos`, logado no perfil que tem função na página. Vale também pro `/copies`. Além disso, o token não tem `pages_manage_ads`, então formulário instantâneo (leadgen_forms) não dá pra ler nem criar via API: formulário novo é sempre no Gerenciador. O WhatsApp da vaga aparece no texto do anúncio (e pode aparecer na tela de agradecimento do formulário), conferir os dois.
**Contexto:** Conjunto de Cascavel na campanha FORM_..._VAGA do Grupo Confiança.

### 2026-11-03 — Reaproveitar anúncio antigo: post orgânico mantém o Instagram, post de anúncio não
**Regra:** Ao recriar um anúncio antigo, ler o criativo original primeiro. Se ele tem `source_instagram_media_id` (veio de post orgânico), criar o criativo novo com esse mesmo ID + `instagram_user_id` + `call_to_action`: o anúncio volta a usar o mesmo post do Instagram, com curtidas e comentários. Se o original é post de anúncio (só `object_story_spec`/`effective_object_story_id`), criar com `object_story_id` mantém o post do Facebook, mas a Meta gera mídia nova no Instagram e a prova social de lá zera. Usar o `effective_instagram_media_id` de um post de anúncio como `source_instagram_media_id` é recusado com subcode 1815897 ("não pertence a um story orgânico do Instagram"). Para duplicar campanha ou conjunto sem levar os anúncios, `POST /{id}/copies` com `deep_copy=false` e `status_option=PAUSED` copia a configuração fiel (inclusive `targeting_automation` e `location_types`).
**Contexto:** Campanha de visitas ao perfil da Fisiolaser montada com 3 anúncios antigos; 2 eram posts de anúncio e vieram com mídia nova no Instagram.

### 2026-11-17 — Localização padrão = cidades da campanha principal do cliente
**Regra:** Todo conjunto novo copia `geo_locations.cities` do conjunto principal de vendas ativo do cliente (com `location_types: ["home","recent"]`). Nunca `countries: ["BR"]` nem estado inteiro, mesmo quando o público é lista de clientes ou público personalizado. Conferir depois com `GET /{adset_id}/targetingsentencelines`. No Grupo Confiança, Londrina/Ibiporã ficam sempre em campanha própria, em paralelo, com LONDRINA no nome.
**Contexto:** Conjunto do Esquenta Black do Grupo Confiança (lista Associados Ativos) foi criado com Brasil inteiro em 16/11. O Douglas corrigiu: o padrão são as cidades da campanha principal.

### 2026-11-17 — Número de WhatsApp do anúncio: promoted_object na criação, no formato do WhatsApp
**Regra:** Pra anúncio de WhatsApp abrir um número específico, criar o conjunto já com `promoted_object: {"page_id": X, "whatsapp_phone_number": "+55DDNNNNNNNN"}` e gravar o mesmo número no criativo (`call_to_action.value.whatsapp_number`). O formato que vale é o ID do WhatsApp, que em linha antiga não tem o 9 (Confiança: `+554896350160` aceito, `+5548996350160` recusado com subcode 1487246 "not linked"). Testar antes com `execution_options=["validate_only"]` no POST do conjunto: aqui a validação é real (número falso é recusado). O campo não pode ser alterado depois (update dá "An unknown error"), então conjunto errado se recria. A leitura do conjunto não devolve o número, só o criativo mostra. Sem o campo, o anúncio cai no número padrão da página.
**Contexto:** Esquenta e Black do Grupo Confiança criados pela API em 16/11 abriam o número padrão da página (fora do rastreamento). A tentativa da Fátima Criança (02/10) provavelmente falhou por usar o número com o 9.

### 2026-11-18 — Imagem diferente por posicionamento (4:5 no feed, 9:16 em stories e reels) funciona via API
**Regra:** Criativo com `object_story_spec` só com `page_id` + `instagram_user_id`, e `asset_feed_spec` com duas imagens rotuladas (`adlabels`), `ad_formats: ["SINGLE_IMAGE"]`, `optimization_type: "PLACEMENT"` e `asset_customization_rules` entra em conjunto NORMAL (não dinâmico), vários anúncios por conjunto. Cada regra precisa listar as posições explicitamente: regra só com `publisher_platforms` não cobre nada e a prévia acusa "O Ad AssetFeed tem 0 regra(s) de direcionamento para o formato INSTAGRAM_STANDARD". Regra 1 (vertical): facebook story/facebook_reels, instagram story/reels/profile_reels, messenger story. Regra 2 (feed): facebook feed/marketplace/video_feeds/search/instream_video/right_hand_column/profile_feed/notification, instagram stream/explore/explore_home/profile_feed/ig_search, messenger_home, audience_network classic/rewarded_video, threads_stream. Conferir com `get_previews` por `ad_format` (só AUDIENCE_NETWORK_OUTSTREAM_VIDEO falha, normal pra imagem). Criativo é imutável: se errar a regra, cria outro e troca com `Ad.api_update(creative={"creative_id": novo})`. CTA `GET_QUOTE` aparece como "Pedir cotação".
**Contexto:** 8 anúncios estáticos de confraternização da Entretec no conjunto ativo da campanha de cadastro (18/11/2026).

### 2026-11-19 — Vídeo diferente por posicionamento: mesma receita da imagem, com video_label
**Regra:** A receita de 18/11 vale para vídeo trocando `images` por `videos` (`video_id` + `thumbnail_hash` + `adlabels`), `ad_formats: ["SINGLE_VIDEO"]` e `video_label` nas `asset_customization_rules`. Entra em conjunto normal, vários anúncios por conjunto. Ao ler o criativo de volta, a Meta mostra **outro `video_id`** (cópia interna do vídeo): conferir o vídeo de cada posicionamento pelo `thumbnail_hash` (subir uma capa própria por formato) e pelas dimensões em `AdVideo.format`, não pelo ID. Subir vídeo local com `AdVideo` + `filepath` (o `create.py video` só aceita URL) e esperar `status.video_status == "ready"` antes de criar o criativo.
**Contexto:** 5 vídeos de confraternização da Entretec (AD16 a AD20), 9:16 em stories e reels e 4:5 no feed.

### 2026-11-19 — Imagem por posicionamento em anúncio de WhatsApp: call_to_actions com app_destination
**Regra:** A receita de 18/11 (asset_feed_spec com feed 4:5 e story 9:16) funciona em conjunto de CONVERSATIONS/WHATSAPP só se o asset_feed_spec levar `call_to_actions: [{"type": "WHATSAPP_MESSAGE", "value": {"app_destination": "WHATSAPP"}}]` além de `call_to_action_types: ["WHATSAPP_MESSAGE"]` e `link_urls: [{"website_url": "https://api.whatsapp.com/send"}]`. Mensagem de boas-vindas vai em `additional_data.page_welcome_message`; não mandar `is_click_to_message`. Sem o `call_to_actions`, criativo, anúncio e prévias passam sem erro, mas depois de ativar o anúncio volta para PAUSED com HARD_ERROR 1815707 ("otimização de respostas somente com anúncios que direcionam o tráfego para o Messenger"). Sempre ler `effective_status` e `issues_info` uns 60s depois de ativar. Conserto: criar criativo novo e trocar com `Ad.api_update(creative={"creative_id": novo}, status="ACTIVE")`, o erro some na hora.
**Contexto:** 5 estáticos da Fátima Esportes (AD20 a AD24) nos dois conjuntos da campanha WHATSAPP_JULHO_26. Formato certo copiado de criativos feitos no Gerenciador em outras contas. Em 27/11/2026 (Fátima Criança Nações, AD13 a AD16): para gravar o número da loja, `whatsapp_number` vai dentro do `value` do `call_to_actions` do asset_feed_spec; é aceito e volta na leitura do criativo. A prévia da API não mostra qual imagem cai em cada posicionamento (o iframe só expõe uma imagem quadrada); conferir no Gerenciador.

### 2026-12-02 — Vídeo por posicionamento em anúncio de WhatsApp: mesma receita, funciona
**Regra:** A receita de imagem por posicionamento em WhatsApp (19/11: `call_to_actions` com `app_destination: WHATSAPP`, `link_urls` api.whatsapp.com/send, boas-vindas em `additional_data.page_welcome_message`) vale igual para vídeo trocando `images` por `videos` (`video_id` + `thumbnail_hash` + `adlabels`), `ad_formats: ["SINGLE_VIDEO"]` e `video_label` nas regras. Em vídeo, o `degrees_of_freedom_spec` só com `text_optimizations`, `enhance_cta` e `advantage_plus_creative` em OPT_OUT foi aceito. Prévias ok em INSTAGRAM_STANDARD/STORY/REELS, MOBILE_FEED_STANDARD e FACEBOOK_STORY_MOBILE; depois de ativar, imagem foi direto para ACTIVE e vídeo ficou em PENDING_REVIEW sem issues. A leitura do criativo devolve `call_to_action_type` vazio no nível de cima (o CTA fica dentro do asset_feed_spec), não é erro.
**Contexto:** AD18 a AD21 de verão da Regularize (WhatsApp padrão da página, sem número gravado, igual aos outros anúncios da conta).

### 2026-12-02 — Regra de teste de criativo: LIFETIME e result funcionam
**Regra:** Em `adrules_library`, `time_preset: LIFETIME` é aceito (bom para julgar conjunto de teste desde o início) e "sem resultado" se escreve `{"field": "result", "operator": "LESS_THAN", "value": 1}` junto com `spent` GREATER_THAN. Campanha ABO de vendas criada com `is_adset_budget_sharing_enabled: False`, sem orçamento nem `bid_strategy` na campanha (vai no conjunto) passou de primeira. Copiar o `targeting` do conjunto principal tirando as chaves de posicionamento dá posicionamento automático, mas a Meta acrescenta `frequently_in` em `location_types`.
**Contexto:** Teste de criativo da Agari (6 conjuntos de R$ 10, regras de pausa por custo por cadastro).

### 2026-11-23 — Histórico de atividades: quem é quem
**Regra:** Em `AdAccount.get_activities`, `actor_name` = "PH Machado" é alteração feita pela API (perfil dono do token, ou seja, o Claude); "Douglas Estevam" é o Douglas no Gerenciador; "Meta" com `rule_info` dentro do `extra_data` é regra automática da conta (o nome vem em `rule_info.rule_latest_name`); "Meta" sem `rule_info` é evento do sistema (análise, cobrança, primeira entrega) e pode ser ignorado. Transições "Processo pendente"/"Análise pendente" são passos intermediários, não decisão. Valor de orçamento no `extra_data` vem em centavos dentro de um dict (`{"type":"payment_amount","old_value":2600}`).
**Contexto:** Montagem da skill `otimizacao` (revisão da carteira), que usa isso para separar decisão do Douglas, mudança feita pelo Claude e regra automática antes de chamar algo de problema.

### 2026-11-23 — Regra automática via API: não existe cost_per_result
**Regra:** Em `POST act_X/adrules_library`, o campo `cost_per_result` volta "(#100) Unrecognized filter field". Pra custo por lead de conjunto que otimiza o evento Lead do pixel, usar `cost_per_lead_fb` (aceito). `result` (contagem) é aceito. Valores de dinheiro em centavos: `spent` 4000 = R$ 40. Para valer só em alguns conjuntos, filtrar `{"field": "adset.id", "operator": "IN", "value": [ids]}` junto com `entity_type ADSET`, `time_preset` (obrigatório quando há filtro de insights) e `attribution_window ACCOUNT_DEFAULT`. Filtro de insights não aceita `IN`/`NOT_IN`. Ler `ad-rules/overview/evaluation-spec` na doc antes de inventar campo, nunca varrer regras de outras contas para "descobrir formato".
**Contexto:** Regras de pausa dos 6 conjuntos de teste de confraternização da Entretec (sem lead após R$ 40; CPL > R$ 40 após R$ 80).

### 2026-11-23 — WhatsApp: nunca reaproveitar criativo entre campanhas de números diferentes
**Regra:** O número de WhatsApp vai gravado dentro do criativo. Nunca criar anúncio com o mesmo `creative_id` (post existente, imagem ou vídeo) em campanha ou conjunto de outra loja/número. Cada loja tem criativo próprio, e o destino de um anúncio nunca se troca sem ordem explícita do Douglas. Antes de criar ou duplicar anúncio de WhatsApp, mapear campanha → número esperado. Loja com número próprio: criar no Gerenciador, ou pela API só pausado, com o Douglas abrindo o anúncio real e confirmando o número antes de ativar. Fátima Criança: campanha `_NACOES` = Nações Shopping (48) 98814-3271; campanha `_CRICIUMA` = Centro/loja de rua (48) 98863-7057.
**Contexto:** Em 02/10/2026 os 5 reels montados à mão pelo Douglas no conjunto de Nações foram replicados pela API (mesmo creative_id) nos 2 conjuntos de Criciúma. A campanha do Centro passou a abrir o WhatsApp de Nações: R$ 698,64 e 109 conversas de 02/10 a 23/11 provavelmente na loja errada. Erro grave, descoberto só em 23/11.

### 2026-11-25 — WhatsApp com post do Instagram: CTA precisa de link; a API recusa alguns números que o Gerenciador lista
**Regra:** Criativo de WhatsApp a partir de post orgânico (`object_id` da página + `instagram_user_id` + `source_instagram_media_id`) só é aceito com `call_to_action: {"type": "WHATSAPP_MESSAGE", "value": {"app_destination": "WHATSAPP", "link": "https://api.whatsapp.com/send", "whatsapp_number": "+55DD..."}}`. Sem o `link` volta subcode 2061015 ("O campo de link é obrigatório"). `page_welcome_message` pode ser copiado do criativo antigo (string JSON). Criativo criado assim **mostra o número na leitura** (`creative{call_to_action}`); criativo feito no Gerenciador nem sempre mostra. Antes de criar, testar cada número com `POST act_X/adsets` + `execution_options=["validate_only"]` usando uma campanha existente. Aceito = dá para usar pela API. Subcode 1487246 **não prova que o número está desvinculado**: a API recusa também o número secundário que o Gerenciador lista. Recusado = montar no Gerenciador, nunca dizer ao cliente que o número não está vinculado sem um print do menu de WhatsApp do conjunto.
**Contexto:** Campanha nova da Fátima Criança Nações (`+554888143271`, aceito). Não é regra de número principal: na Confiança a API aceita o comercial central `+554896350160`, que não é o padrão da página. O Centro (48 8863-7057) foi recusado em todos os formatos. Concluí que não estava vinculado, e o print do Douglas mostrou os dois números no menu do Gerenciador. Mesmo caso de Londrina no Grupo Confiança; ver também a entrada de 2026-10-02.

### 2026-11-25 — Campanha de alcance pode reusar criativo de WhatsApp da mesma conta
**Regra:** Conjunto `OUTCOME_AWARENESS` / `optimization_goal: REACH` com `frequency_control_specs` (ex.: 2 a cada 7 dias), `promoted_object: {page_id}` e `end_time` aceitou anúncios com `creative_id` de criativos de WhatsApp (CTA `WHATSAPP_MESSAGE` com número gravado). Mesmo número, mesmo cliente: não fere a regra de destino. Conferir `effective_status` e `issues_info` depois da análise.
**Contexto:** Alcance da base de associados do Grupo Confiança com os 2 vídeos do Esquenta, R$ 60/dia até 27/11.

### 2026-12-03 — WhatsApp: número dos anúncios antigos SEMPRE, na dúvida perguntar (segunda vez)
**Regra:** Antes de criar ou trocar qualquer anúncio de WhatsApp, mesmo criativo novo num conjunto que já roda, saber o número que os anúncios antigos daquela conta abrem, pelo `whatsapp_anuncios` do `contas.yaml`. Sem o campo ou com qualquer dúvida, perguntar ao Douglas antes de criar. Conjunto sem `whatsapp_phone_number` não garante nada: a API não lê o número escolhido no Gerenciador, e anúncio criado pela API sem `whatsapp_number` no criativo cai no WhatsApp padrão da página, que pode não ser o da loja. A prévia mostra esse padrão da página em todos os anúncios (inclusive nos do Gerenciador que abrem outro número), então prévia nunca prova destino. Criar com o número gravado no `call_to_actions[].value.whatsapp_number` do asset_feed_spec, testar antes com `validate_only`, subir PAUSED e só ativar depois que o Douglas abrir o anúncio real.
**Contexto:** SDF Tietê, 30/11/2026: AD07_C_01_IMG_BARRA_DE_CALCA (anúncio 52613056622405, criativo 1190373956651984) criado pela API no QUARTA_DA_BARRA só com `app_destination: WHATSAPP`, sem número, e ativado. Abriu o (11) 98870-8859 (padrão da página) em vez do (11) 94708-3030, que é o número de todos os anúncios do Tietê. R$ 58,32 e 2 conversas no número errado até ser pausado em 03/12. Segunda vez depois da Fátima Criança (02/10).
