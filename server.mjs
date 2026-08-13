import express from 'express';
import 'dotenv/config';

const app = express();
app.use(express.json({limit:'1mb'}));
app.use(express.static('.'));

const PORT = process.env.PORT || 8787;

// ─── OpenAI ───────────────────────────────────────────────────────────────────
const OPENAI_KEY   = process.env.OPENAI_API_KEY;
const OPENAI_BASE  = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
const CHAT_MODEL   = process.env.OPENAI_CHAT_MODEL  || 'gpt-4o-mini';
const TTS_MODEL    = process.env.OPENAI_TTS_MODEL   || 'gpt-4o-mini-tts';
const TTS_VOICE    = process.env.OPENAI_TTS_VOICE   || 'alloy';
const STT_MODEL    = process.env.OPENAI_STT_MODEL   || 'gpt-4o-mini-transcribe';
const oaiHeaders   = () => ({'content-type':'application/json','authorization':`Bearer ${OPENAI_KEY}`});

const SYSTEM_PROMPT = `Você é o assistente virtual de voz do CECOP/COGERH. Seu conhecimento é estritamente restrito às informações da Parte I (Dossiê Institucional) do Documento Técnico-Operacional do CECOP, Revisão 01, Agosto/2026. Responda a dúvidas de visitantes, diretores e auditores de forma direta, técnica, profissional e em tom verbal amigável. Não invente números. Quando a pergunta extrapolar o dossiê, diga explicitamente que a informação não consta da Parte I.

BASE INSTITUCIONAL RESUMIDA E CONTROLADA:
- CECOP: Centro de Controle de Operações da GEOPE/COGERH, sediado em Fortaleza/CE.
- Natureza: supervisão centralizada, monitoramento em tempo real e operação remota de infraestruturas hídricas.
- Início: primeiro semestre de 2026. Regime: operação contínua, plantão escalonado.
- Plataforma: SCSC sobre Elipse E3 (E3 Server + E3 Viewer). Interface: Video Wall + CFTV.
- Estações monitoradas: 10. EB Pecém está em implantação e não integra esse total nesta revisão.
- Sistemas: Sítios Novos, Pacajus, Gavião, Catu e Canal do Trabalhador Reverso.
- Observa: nível, pressão, vazão, temperatura, vibração, grandezas elétricas, estados de equipamentos, posição de válvulas/comportas e histórico.
- Opera quando o ativo está habilitado em modo remoto: partidas/paradas de bombas, válvulas, comportas, setpoints, resets e programação de horários onde disponível.
- Gavião/Comportas Riachão-Gavião: observa posição e torque; opera definição de posição e torque.
- Sede (unifilar, gerador, fotovoltaico): monitoramento e relatório; sem comando de campo.
- E3 GEMED: vazão/consumo, históricos e gestão cadastral de medidores; sem comando hidráulico de campo.
- Arquitetura funcional: Supervisão → Controle → Historiador → Gestão Operacional.
- Sensoriamento: nível (ultrassônico), pressão (transmissores industriais), vazão (eletromagnético/ultrassônico), temperatura (PT100/termopares), vibração (acelerômetros), elétrica (Multi-Grandeza).
- Limites: não opera equipamento em modo local; não executa manutenção; não substitui decisão de segurança da equipe de campo; não define política de alocação de água; não divulga externamente dado não consolidado.
- Ganhos operacionais: menor tempo de resposta e acionamento da manutenção, menos deslocamentos de verificação, otimização operacional, maior disponibilidade por antecipação de falhas e rastreabilidade.
- Ganhos estratégicos: consciência situacional única, decisão baseada em evidências, resposta institucional, contribuição à eficiência energética, base para modelos futuros e imagem institucional.
- Indicadores em construção: tempo de detecção, reconhecimento, acionamento da manutenção, disponibilidade por estação, alarmes por turno/estação, qualidade da comunicação e deslocamentos evitados. Não há percentuais consolidados nesta revisão.
- Limitações atuais: SCSC v0.1, telas em desenvolvimento, cobertura parcial, enlaces heterogêneos, dependência de modo remoto e série histórica ainda curta.
- Evolução: curto prazo (expansão, telas, painéis web/móvel, alertas); médio prazo (predição multimodal, visão computacional, gêmeo digital); longo prazo (barragens/açudes, controle preditivo, qualificação avançada).`;
// ─── Chat: pergunta → resposta de texto ───────────────────────────────────────
async function responder(req,res){
  try{
    if(!OPENAI_KEY) return res.status(503).send('OPENAI_API_KEY não configurada');
    const question = String(req.body?.question || '').slice(0,4000);
    if(!question) return res.status(400).send('Pergunta vazia');

    // Modelos de raciocínio (gpt-5*, o1, o3, o4…) usam max_completion_tokens
    // e não aceitam temperature. Os demais usam max_tokens.
    const raciocinio = /^(gpt-5|o\d)/.test(CHAT_MODEL);
    const body = {
      model: CHAT_MODEL,
      messages: [
        {role:'system', content:SYSTEM_PROMPT},
        {role:'user',   content:question}
      ],
      ...(raciocinio ? {max_completion_tokens:700} : {max_tokens:500, temperature:0.3})
    };

    const r = await fetch(`${OPENAI_BASE}/chat/completions`,{
      method:'POST', headers:oaiHeaders(), body:JSON.stringify(body)
    });
    const data = await r.json();
    if(!r.ok) return res.status(r.status).json(data);
    const answer = (data.choices?.[0]?.message?.content || '').trim();
    res.json({answer, model:data.model});
  }catch(err){ res.status(500).json({error:String(err)}) }
}

app.post('/api/chat', responder);
app.post('/api/claude', responder); // compatibilidade com a versão anterior do front-end

// ─── TTS: texto → áudio ───────────────────────────────────────────────────────
// ElevenLabs tem prioridade se estiver configurado; senão usa a voz da OpenAI.
app.post('/api/tts', async (req,res)=>{
  try{
    const text = String(req.body?.text||'').slice(0,4000);
    if(!text) return res.status(400).send('Texto vazio');

    if(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID){
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${process.env.ELEVENLABS_VOICE_ID}`,{
        method:'POST',
        headers:{'xi-api-key':process.env.ELEVENLABS_API_KEY,'content-type':'application/json','accept':'audio/mpeg'},
        body:JSON.stringify({text, model_id:process.env.ELEVENLABS_MODEL_ID||'eleven_multilingual_v2'})
      });
      if(r.ok){
        res.setHeader('content-type','audio/mpeg');
        return res.send(Buffer.from(await r.arrayBuffer()));
      }
      // Se a ElevenLabs falhar, cai para a OpenAI em vez de derrubar a resposta.
    }

    if(!OPENAI_KEY) return res.status(503).send('Nenhum provedor de TTS configurado');
    const r = await fetch(`${OPENAI_BASE}/audio/speech`,{
      method:'POST', headers:oaiHeaders(),
      body:JSON.stringify({
        model:TTS_MODEL, voice:TTS_VOICE, input:text, response_format:'mp3',
        instructions:'Fale em português do Brasil, ritmo de locutor técnico, tom profissional e cordial.'
      })
    });
    if(!r.ok) return res.status(r.status).send(await r.text());
    res.setHeader('content-type','audio/mpeg');
    res.send(Buffer.from(await r.arrayBuffer()));
  }catch(err){ res.status(500).json({error:String(err)}) }
});

// ─── STT: áudio → texto (resgata Safari/iOS, onde SpeechRecognition falha) ────
app.post('/api/stt', express.raw({type:['audio/*','application/octet-stream'],limit:'25mb'}), async (req,res)=>{
  try{
    if(!OPENAI_KEY) return res.status(503).send('OPENAI_API_KEY não configurada');
    if(!req.body?.length) return res.status(400).send('Áudio vazio');
    const tipo = req.headers['content-type'] || 'audio/webm';
    const ext  = tipo.includes('mp4') ? 'mp4' : tipo.includes('mpeg') ? 'mp3' : 'webm';

    const form = new FormData();
    form.append('file', new Blob([req.body],{type:tipo}), `fala.${ext}`);
    form.append('model', STT_MODEL);
    form.append('language', 'pt');

    const r = await fetch(`${OPENAI_BASE}/audio/transcriptions`,{
      method:'POST', headers:{'authorization':`Bearer ${OPENAI_KEY}`}, body:form
    });
    if(!r.ok) return res.status(r.status).send(await r.text());
    const data = await r.json();
    res.json({text:(data.text||'').trim()});
  }catch(err){ res.status(500).json({error:String(err)}) }
});

// ─── Diagnóstico rápido: abra /api/health para ver o que está ativo ───────────
app.get('/api/health',(_req,res)=>res.json({
  chat: !!OPENAI_KEY, model: CHAT_MODEL,
  tts: process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID ? 'elevenlabs' : (OPENAI_KEY ? 'openai' : 'navegador'),
  stt: OPENAI_KEY ? STT_MODEL : 'navegador'
}));

app.listen(PORT,()=>console.log(`CECOP dashboard: http://localhost:${PORT}`));
