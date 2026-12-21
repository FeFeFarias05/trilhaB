const TIMEOUT_MS = 30000;

export async function* streamGemini(
  key: string,
  model: string,
  system: string,
  prompt: string,
  signal: AbortSignal,
): AsyncGenerator<string> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
      }),
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
    },
  );
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error(`gemini responded ${response.status}`);
  }
  const decoder = new TextDecoder();
  let buffer = '';
  let end: string | undefined;
  for await (const bytes of response.body) {
    buffer += decoder.decode(bytes, { stream: true });
    const events = buffer.split(/\r?\n\r?\n/);
    buffer = events.pop() ?? '';
    for (const event of events) {
      const parsed = readEvent(event);
      end = parsed.end ?? end;
      if (parsed.text) yield parsed.text;
    }
  }
  const rest = readEvent(buffer);
  end = rest.end ?? end;
  if (rest.text) yield rest.text;
  if (end !== 'STOP')
    throw new Error(`gemini finished with ${(end ?? 'none').slice(0, 20)}`);
}

function readEvent(event: string): { text: string; end?: string } {
  const data = event
    .split(/\r?\n/)
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim())
    .join('');
  if (!data) return { text: '' };
  const body = JSON.parse(data) as {
    candidates?: {
      content?: { parts?: { text?: unknown }[] };
      finishReason?: unknown;
    }[];
  };
  const candidate = body.candidates?.[0];
  return {
    text: (candidate?.content?.parts ?? [])
      .map((p) => (typeof p.text === 'string' ? p.text : ''))
      .join(''),
    end:
      typeof candidate?.finishReason === 'string'
        ? candidate.finishReason
        : undefined,
  };
}
