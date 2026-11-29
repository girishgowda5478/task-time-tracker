import type { EnvConfig } from '../config/env.js';

export interface EnhancedTaskSuggestion {
  title: string;
  description: string;
  source: 'gemini' | 'openai' | 'smart-nlp';
}

function toTitleCase(text: string): string {
  const minorWords = new Set(['a', 'an', 'the', 'and', 'or', 'for', 'of', 'in', 'on', 'to', 'with', 'at', 'by']);
  return text
    .trim()
    .split(/\s+/)
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (lower === 'ui' || lower === 'ux' || lower === 'api' || lower === 'pr' || lower === 'qa' || lower === 'db' || lower === 'sql') {
        return lower.toUpperCase();
      }
      if (index > 0 && minorWords.has(lower)) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

function normalizeSubject(subject: string): string {
  const cleaned = subject.trim().replace(/[.?!]+$/, '');
  if (!cleaned) return '';
  if (/^(the\s+)?designer$/i.test(cleaned)) {
    return 'UI Designer';
  }
  if (/^(the\s+)?backend$/i.test(cleaned)) {
    return 'Backend API';
  }
  if (/^(the\s+)?frontend$/i.test(cleaned)) {
    return 'Frontend UI';
  }
  return toTitleCase(cleaned);
}

/**
 * Deterministic smart NLP enhancer used when no external AI key is configured
 * or when an external AI request fails/times out.
 */
export function smartEnhanceTask(rawInput: string): EnhancedTaskSuggestion {
  const input = rawInput.trim().replace(/\s+/g, ' ');
  const lower = input.toLowerCase();

  // Pattern 1: "follow up with <person/team>"
  const followUpMatch = input.match(/^follow[\s-]*up\s+(?:with\s+)?(.+)$/i);
  if (followUpMatch) {
    const rawTarget = followUpMatch[1];
    const target = normalizeSubject(rawTarget);
    if (/designer/i.test(rawTarget)) {
      return {
        title: `Follow up with ${target}`,
        description: 'Send a Slack message to confirm wireframe delivery status and review any open design questions.',
        source: 'smart-nlp',
      };
    }
    return {
      title: `Follow up with ${target}`,
      description: `Reach out to ${target} for a status update, clarify blockers, and confirm the next delivery milestone.`,
      source: 'smart-nlp',
    };
  }

  // Pattern 2: "fix <bug/issue>"
  const fixMatch = input.match(/^(?:fix|resolve|debug)\s+(.+)$/i);
  if (fixMatch) {
    const target = normalizeSubject(fixMatch[1]);
    return {
      title: `Resolve ${target}`,
      description: `Reproduce the issue around ${fixMatch[1].trim()}, identify the root cause, implement a fix, and verify with tests.`,
      source: 'smart-nlp',
    };
  }

  // Pattern 3: "review <PR/doc/code>"
  const reviewMatch = input.match(/^(?:review|check|audit)\s+(.+)$/i);
  if (reviewMatch) {
    const target = normalizeSubject(reviewMatch[1]);
    return {
      title: `Review ${target}`,
      description: `Inspect ${reviewMatch[1].trim()} for edge cases, clarity, and acceptance criteria, then leave actionable feedback.`,
      source: 'smart-nlp',
    };
  }

  // Pattern 4: "prepare/draft/write <doc/notes/plan>"
  const writeMatch = input.match(/^(?:prepare|draft|write|create|update)\s+(.+)$/i);
  if (writeMatch) {
    const target = normalizeSubject(writeMatch[1]);
    return {
      title: `${toTitleCase(input.split(' ')[0])} ${target}`,
      description: `Outline key points for ${writeMatch[1].trim()}, organize structured sections, and share the finalized draft for feedback.`,
      source: 'smart-nlp',
    };
  }

  // Pattern 5: "call/meet/sync with <person>"
  const syncMatch = input.match(/^(?:call|meet|sync|schedule)\s+(?:with\s+)?(.+)$/i);
  if (syncMatch) {
    const target = normalizeSubject(syncMatch[1]);
    return {
      title: `Sync with ${target}`,
      description: `Schedule a short check-in with ${target}, prepare agenda items beforehand, and capture action items afterward.`,
      source: 'smart-nlp',
    };
  }

  // Pattern 6: "build/implement/add <feature>"
  const buildMatch = input.match(/^(?:build|implement|add|setup|set up|deploy)\s+(.+)$/i);
  if (buildMatch) {
    const verb = input.toLowerCase().startsWith('set up')
      ? 'Set Up'
      : toTitleCase(input.split(' ')[0]);
    const target = normalizeSubject(buildMatch[1]);
    return {
      title: `${verb} ${target}`,
      description: `Design and implement ${buildMatch[1].trim()}, handle validation and edge cases, and verify end-to-end functionality.`,
      source: 'smart-nlp',
    };
  }

  // Default enhancement
  const title = toTitleCase(input);
  const capitalizedInput = lower.charAt(0).toUpperCase() + lower.slice(1);
  return {
    title,
    description: `Complete "${capitalizedInput}" with clear acceptance criteria, track progress, and document outcomes once finished.`,
    source: 'smart-nlp',
  };
}

function parseJsonObject(text: string): { title?: string; description?: string } | null {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    const parsed = JSON.parse(candidate) as Record<string, unknown>;
    if (typeof parsed.title === 'string' && typeof parsed.description === 'string') {
      return {
        title: parsed.title.trim().slice(0, 160),
        description: parsed.description.trim().slice(0, 2000),
      };
    }
  } catch {
    return null;
  }
  return null;
}

async function enhanceWithGemini(rawInput: string, apiKey: string): Promise<EnhancedTaskSuggestion | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const prompt = [
      'Convert this brief natural-language task note into a clear, concise task title and a structured 1-2 sentence actionable description.',
      'Return ONLY valid JSON with keys "title" and "description".',
      `Input: ${JSON.stringify(rawInput)}`,
    ].join('\n');

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    const parsed = parseJsonObject(text);
    if (!parsed?.title || !parsed.description) return null;
    return {
      title: parsed.title,
      description: parsed.description,
      source: 'gemini',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function enhanceWithOpenAi(rawInput: string, apiKey: string): Promise<EnhancedTaskSuggestion | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.3,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Convert a brief task note into JSON with "title" (concise, action-oriented) and "description" (clear 1-2 sentence actionable details).',
          },
          { role: 'user', content: rawInput },
        ],
      }),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content;
    if (!text) return null;
    const parsed = parseJsonObject(text);
    if (!parsed?.title || !parsed.description) return null;
    return {
      title: parsed.title,
      description: parsed.description,
      source: 'openai',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function enhanceTaskInput(
  rawInput: string,
  env: EnvConfig
): Promise<EnhancedTaskSuggestion> {
  if (env.geminiApiKey) {
    const geminiResult = await enhanceWithGemini(rawInput, env.geminiApiKey);
    if (geminiResult) return geminiResult;
  }
  if (env.openaiApiKey) {
    const openAiResult = await enhanceWithOpenAi(rawInput, env.openaiApiKey);
    if (openAiResult) return openAiResult;
  }
  return smartEnhanceTask(rawInput);
}
