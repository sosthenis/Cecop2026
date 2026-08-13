import express from 'express';
import 'dotenv/config';

const app = express();
app.use(express.json({limit:'1mb'}));
app.use(express.static('.'));

const PORT = process.env.PORT || 8787;
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-4-5';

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

app.post('/api/claude', async (req,res)=>{
  try{
    if(!process.env.ANTHROPIC_API_KEY) return res.status(503).send('ANTHROPIC_API_KEY não configurada');
    const question = String(req.body?.question || '').slice(0,4000);
    const response = await fetch('https://api.anthropic.com/v1/messages',{
      method:'POST',
      headers:{
        'content-type':'application/json',
        'x-api-key':process.env.ANTHROPIC_API_KEY,
        'anthropic-version':'2023-06-01'
      },
      body:JSON.stringify({model:CLAUDE_MODEL,max_tokens:500,system:SYSTEM_PROMPT,messages:[{role:'user',content:question}]})
    });
    const data=await response.json();
    if(!response.ok) return res.status(response.status).json(data);
    const answer=(data.content||[]).filter(x=>x.type==='text').map(x=>x.text).join('\n').trim();
    res.json({answer});
  }catch(err){res.status(500).json({error:String(err)})}
});

app.post('/api/tts', async (req,res)=>{
  try{
    if(!process.env.ELEVENLABS_API_KEY || !process.env.ELEVENLABS_VOICE_ID) return res.status(503).send('ElevenLabs não configurado');
    const text=String(req.body?.text||'').slice(0,5000);
    const r=await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${process.env.ELEVENLABS_VOICE_ID}`,{
      method:'POST',
      headers:{'xi-api-key':process.env.ELEVENLABS_API_KEY,'content-type':'application/json','accept':'audio/mpeg'},
      body:JSON.stringify({text,model_id:process.env.ELEVENLABS_MODEL_ID||'eleven_multilingual_v2'})
    });
    if(!r.ok) return res.status(r.status).send(await r.text());
    res.setHeader('content-type','audio/mpeg');
    const ab=await r.arrayBuffer();res.send(Buffer.from(ab));
  }catch(err){res.status(500).json({error:String(err)})}
});

app.listen(PORT,()=>console.log(`CECOP dashboard: http://localhost:${PORT}`));
