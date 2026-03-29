import { settingsService } from './settings-service';

function requestsFlashTldr(prompt: string): boolean {
  return /TL;DR|Resumen\s*['\"]?Flash|3\s+puntos\s+clave|3\s+bullets?/i.test(prompt);
}

function containsFlashTldr(summary: string): boolean {
  return /TL;DR|Resumen\s*Flash/i.test(summary);
}

function toText(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }

  if (value === null || value === undefined) {
    return '';
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

function buildFlashBullets(summary: string): string[] {
  const clean = summary
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#+\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 40);

  const selected = sentences.slice(0, 3);
  if (selected.length === 3) {
    return selected;
  }

  const fallback = clean.slice(0, 480);
  const chunkSize = Math.max(80, Math.floor(fallback.length / 3));
  const chunks: string[] = [];

  for (let i = 0; i < 3; i++) {
    const start = i * chunkSize;
    const end = i === 2 ? fallback.length : (i + 1) * chunkSize;
    const chunk = fallback.slice(start, end).trim();
    if (chunk.length > 0) {
      chunks.push(chunk);
    }
  }

  while (chunks.length < 3) {
    chunks.push('Punto clave adicional relevante del contenido.');
  }

  return chunks.slice(0, 3);
}

export async function enforceSummaryFlashIfConfigured(userId: string, summary: string): Promise<string> {
  const [baseEffective, userSettings, baseSystem] = await Promise.all([
    settingsService.getEffectiveSetting(userId, 'ai.prompt.summary', ''),
    settingsService.getUserSettings(userId),
    settingsService.getSystemSetting('ai.prompt.summary', ''),
  ]);

  const promptPool = [
    baseEffective,
    userSettings?.['ai.prompt.summary'],
    baseSystem,
  ]
    .map(toText)
    .filter(Boolean)
    .join('\n');

  const requiresFlash = requestsFlashTldr(promptPool);
  if (!requiresFlash || containsFlashTldr(summary)) {
    return summary;
  }

  const bullets = buildFlashBullets(summary);
  const flashSection = [
    '### Resumen Flash (TL;DR)',
    ...bullets.map((bullet) => `- ${bullet}`),
  ].join('\n');

  return `${summary.trim()}\n\n${flashSection}`;
}
