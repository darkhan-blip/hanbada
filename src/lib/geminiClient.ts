/**
 * Optional Gemini Interactions API review client for the Writing module.
 * Uses user-supplied API key stored locally; 100% optional.
 */

export interface GeminiReviewResult {
  feedbackMarkdown: string;
}

interface InteractionContentPart {
  type?: string;
  text?: string;
}

interface InteractionStep {
  type?: string;
  content?: InteractionContentPart[];
}

interface InteractionResponse {
  output_text?: string;
  steps?: InteractionStep[];
  outputs?: InteractionContentPart[];
  error?: { message?: string };
}

export async function reviewKoreanWritingWithGemini(params: {
  apiKey: string;
  model?: string;
  taskTitle: string;
  taskPromptRu: string;
  targetLevel: number;
  userTextKr: string;
}): Promise<GeminiReviewResult> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) {
    throw new Error('Укажите Gemini API-ключ в Настройках.');
  }
  const model = params.model?.trim() || 'gemini-3.8-flash';

  const systemInstruction = [
    'Ты — опытный преподаватель корейского языка и экзаменатор TOPIK I–II, объясняющий на русском языке.',
    'Проверь короткий текст ученика на корейском языке.',
    'Структурируй разбор чётко и кратко на русском:',
    '1) Общая оценка (1–2 предложения, соответствие уровню TOPIK и стилю речи).',
    '2) Исправленный естественный вариант на корейском.',
    '3) Разбор ошибок (орфография/띄어쓰기, частицы, грамматика, лексика) — по пунктам.',
    '4) 1–2 совета, как сделать текст естественнее.',
  ].join('\n');

  const prompt = [
    `Задание (${params.targetLevel} гып): ${params.taskTitle}`,
    `Условие: ${params.taskPromptRu}`,
    '',
    'Текст ученика на корейском:',
    params.userTextKr,
  ].join('\n');

  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
      'Api-Revision': '2026-05-20',
    },
    body: JSON.stringify({
      model,
      system_instruction: systemInstruction,
      input: prompt,
      store: false,
      generation_config: {
        max_output_tokens: 1200,
      },
    }),
  });

  const data = (await response.json().catch(() => ({}))) as InteractionResponse;
  if (!response.ok) {
    const msg = data?.error?.message || `HTTP ${response.status}`;
    throw new Error(`Ошибка Gemini API: ${msg}`);
  }

  // Extract output_text or trailing model_output steps per Interactions API schema
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return { feedbackMarkdown: data.output_text.trim() };
  }

  if (Array.isArray(data.steps)) {
    const texts: string[] = [];
    for (const step of data.steps) {
      if (step.type === 'model_output' && Array.isArray(step.content)) {
        for (const part of step.content) {
          if (part.type === 'text' && typeof part.text === 'string') {
            texts.push(part.text);
          }
        }
      }
    }
    if (texts.length > 0) {
      return { feedbackMarkdown: texts.join('\n').trim() };
    }
  }

  if (Array.isArray(data.outputs)) {
    const texts = data.outputs
      .filter((p) => p.type === 'text' && typeof p.text === 'string')
      .map((p) => p.text as string);
    if (texts.length > 0) {
      return { feedbackMarkdown: texts.join('\n').trim() };
    }
  }

  throw new Error('Gemini API вернул пустой ответ.');
}
