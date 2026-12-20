# Google Agenda por usuário

A integração é opcional. Sem VITE_CALENDAR_API no build o botão fica oculto e a importação ICS continua disponível.

1. Use uma origem HTTPS exclusiva do AVITTA. Páginas sob caminhos distintos no mesmo domínio compartilham armazenamento e permissões de origem. Evite domínio compartilhado com outros projetos.
2. No projeto Google Cloud do aplicativo, habilite Calendar API e configure público, privacidade, usuários de teste e cliente OAuth Web com a origem JavaScript exata do PWA. Use o fluxo de código em popup com openid e calendar.events.readonly. Verifique o consentimento e conclua a verificação exigida pelo Google antes de abrir ao público.
3. Em Node 22.24 ou compatível, instale com npm ci nesta pasta. Forneça AVITTA_ORIGIN (origem HTTPS sem barra final), GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, AVITTA_KEY (32 bytes aleatórios estáveis em base64) via gerenciador de segredos e AVITTA_DB (caminho absoluto privado e persistente para SQLite). Nunca enviar segredos ao navegador ou ao Git.
4. Execute npm start com usuário dedicado. Encaminhe a API HTTPS para 127.0.0.1 porta 18943 preservando Origin e Authorization, sem gravar corpos ou cabeçalhos sensíveis em logs. Limite requisições por IP no proxy. No passo de build do PWA forneça VITE_CALENDAR_API com a URL pública base desse serviço.
5. Teste duas contas reais em navegadores separados, revogação, reconexão e retorno do Foco. Verifique o consentimento inicial e a renovação. Se o Google não devolver autorização renovável, revogue a concessão anterior no Google e reconecte.

O servidor guarda autorização renovável cifrada por até 90 dias. O navegador mantém a sessão e os eventos localmente. Desconectar oculta os eventos vinculados e tenta revogar a autorização Google, o que pode atingir outros dispositivos da mesma conta. O perfil local, tarefas manuais e arquivos ICS continuam compartilhados no mesmo perfil de navegador. Para dispositivos compartilhados use perfis de navegador distintos. O filtro visual não protege arquivos locais de quem tem acesso ao aparelho.

A leitura é da agenda principal, com eventos com hora marcada nos próximos 90 dias. Eventos de dia inteiro ficam de fora. Uma cópia ICS correspondente continua local e independente. Não há escrita no Google nem envio de fotos. Testes com provedor simulado via npm test nesta pasta.
