const TIMEOUT_MS = 30000;

export async function* streamGemini(
  chave: string,
  modelo: string,
  sistema: string,
  prompt: string,
  sinal: AbortSignal,
): AsyncGenerator<string> {
  const resposta = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:streamGenerateContent?alt=sse`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': chave },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sistema }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 1024,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
      redirect: 'error',
      signal: AbortSignal.any([sinal, AbortSignal.timeout(TIMEOUT_MS)]),
    },
  );
  if (!resposta.ok || !resposta.body) {
    await resposta.body?.cancel();
    throw new Error(`gemini respondeu ${resposta.status}`);
  }
  const decodificador = new TextDecoder();
  let buffer = '';
  for await (const bytes of resposta.body) {
    buffer += decodificador.decode(bytes, { stream: true });
    const eventos = buffer.split(/\r?\n\r?\n/);
    buffer = eventos.pop() ?? '';
    for (const evento of eventos) {
      const texto = textoDoEvento(evento);
      if (texto) yield texto;
    }
  }
  const resto = textoDoEvento(buffer);
  if (resto) yield resto;
}

function textoDoEvento(evento: string): string {
  const dados = evento
    .split(/\r?\n/)
    .filter((linha) => linha.startsWith('data:'))
    .map((linha) => linha.slice(5).trim())
    .join('');
  if (!dados) return '';
  const corpo = JSON.parse(dados) as {
    candidates?: { content?: { parts?: { text?: unknown }[] } }[];
  };
  return (corpo.candidates?.[0]?.content?.parts ?? [])
    .map((p) => (typeof p.text === 'string' ? p.text : ''))
    .join('');
}
