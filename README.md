# CECOP — Dashboard Institucional (Parte I)

Dashboard web responsivo, dark mode, navegação por drill-down, filtros por sistema/UTR, matriz Observa × Opera, arquitetura técnica, sensoriamento, governança, limitações, timeline e assistente de voz.

## Executar sem API
Abra `index.html` diretamente. Todo o dashboard funciona. O assistente usa respostas locais para as três perguntas de demonstração e `SpeechSynthesis` como voz de fallback.

## Executar com a API da OpenAI
1. Instale Node.js 20+ (o servidor usa `FormData` e `Blob` nativos).
2. Copie `.env.example` para `.env`.
3. Preencha `OPENAI_API_KEY`.
4. Opcionalmente troque `OPENAI_CHAT_MODEL` e `OPENAI_TTS_VOICE`.
5. Rode:

```bash
npm install
npm start
```

6. Abra `http://localhost:8787`. Para conferir o que está ativo: `http://localhost:8787/api/health`.

> A chave da API é cobrada por uso e é separada da assinatura do ChatGPT Plus/Pro.
> Crie a chave em platform.openai.com/api-keys e defina um limite de gasto no projeto.

## Arquitetura de voz
- **Captura:** `SpeechRecognition` do navegador quando disponível (Chrome, Edge, Android). Onde não existe (Safari, iOS), o áudio é gravado com `MediaRecorder` e transcrito em `/api/stt` com `gpt-4o-mini-transcribe`.
- **LLM:** OpenAI Chat Completions via proxy backend `/api/chat`. O prompt de sistema fixa o escopo no Dossiê Institucional.
- **Reprodução:** `/api/tts` usa ElevenLabs quando as duas variáveis dela estão preenchidas; caso contrário usa a voz da OpenAI (`gpt-4o-mini-tts`). Se ambas falharem, cai para `window.speechSynthesis`.

## Rotas do backend
| Rota | Método | Função |
|---|---|---|
| `/api/chat` | POST | `{question}` → `{answer, model}` |
| `/api/claude` | POST | alias de `/api/chat`, mantido por compatibilidade |
| `/api/tts` | POST | `{text}` → `audio/mpeg` |
| `/api/stt` | POST | corpo `audio/webm` ou `audio/mp4` → `{text}` |
| `/api/health` | GET | provedores ativos |

## Trocar de modelo
`OPENAI_CHAT_MODEL` aceita qualquer modelo de chat da conta. O servidor detecta modelos de raciocínio (`gpt-5*`, `o1`, `o3`, `o4`) e envia `max_completion_tokens` sem `temperature`; os demais recebem `max_tokens`. Para respostas faladas, modelos menores (`gpt-4o-mini`) são preferíveis: mais baratos e com menos latência, o que importa mais que profundidade num assistente de balcão.

## Segurança
As chaves ficam somente no servidor (`.env`, fora do controle de versão). Não coloque chave da OpenAI ou ElevenLabs dentro do HTML ou de JavaScript entregue ao navegador. Por isso este dashboard não funciona com assistente no GitHub Pages puro: precisa do Node rodando em algum host.

## Fonte de conteúdo
Documento Técnico-Operacional do CECOP — Parte I: Dossiê Institucional — Revisão 01 — Agosto/2026.
