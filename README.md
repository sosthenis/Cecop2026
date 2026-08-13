# CECOP — Dashboard Institucional (Parte I)

Dashboard web responsivo, dark mode, navegação por drill-down, filtros por sistema/UTR, matriz Observa × Opera, arquitetura técnica, sensoriamento, governança, limitações, timeline e assistente de voz.

## Executar sem API
Abra `index.html` diretamente. Todo o dashboard funciona. O assistente usa respostas locais para as três perguntas de demonstração e `SpeechSynthesis` como TTS de fallback.

## Executar com Claude API + ElevenLabs opcional
1. Instale Node.js 20+.
2. Copie `.env.example` para `.env`.
3. Preencha `ANTHROPIC_API_KEY`.
4. Opcionalmente preencha `ELEVENLABS_API_KEY` e `ELEVENLABS_VOICE_ID`.
5. Rode:

```bash
npm install
npm start
```

6. Abra `http://localhost:8787`.

## Arquitetura de voz
- Captura: Web Speech API (`SpeechRecognition`) quando disponível.
- LLM: Claude Messages API via proxy backend `/api/claude`.
- Reprodução: ElevenLabs `/api/tts` quando configurado; fallback para `window.speechSynthesis`.

## Segurança
As chaves de API ficam somente no servidor (`.env`). Não coloque chaves Anthropic/ElevenLabs dentro do HTML ou JavaScript entregue ao navegador.

## Fonte de conteúdo
Documento Técnico-Operacional do CECOP — Parte I: Dossiê Institucional — Revisão 01 — Agosto/2026.
