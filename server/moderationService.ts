import { GoogleGenAI, Type } from '@google/genai';
import {
  evaluateContentSafetyDeterministic,
  type SafetyEvaluationInput,
} from '../src/shared/moderation.ts';
import type { ViolationCategory } from '../src/shared/types.ts';

export interface FullModerationResult {
  allowed: boolean;
  engine: string;
  matchedCategories: ViolationCategory[];
  reason: string;
  summary: string;
  upstreamError?: string;
}

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

export async function moderateSubmission(
  input: SafetyEvaluationInput
): Promise<FullModerationResult> {
  // Step 1: Fast deterministic policy & URL integrity check
  const deterministic = evaluateContentSafetyDeterministic(input);
  if (!deterministic.allowed) {
    return {
      allowed: false,
      engine: 'Automated Policy Engine',
      matchedCategories: deterministic.matchedCategories,
      reason: deterministic.reason,
      summary: deterministic.summary,
    };
  }

  // Step 2: Server-side Gemini safety audit when API key is configured
  const apiKey = getConfiguredApiKey();
  if (!apiKey) {
    return {
      allowed: true,
      engine: 'Automated Policy Engine',
      matchedCategories: [],
      reason: deterministic.reason,
      summary: deterministic.summary,
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const prompt = [
    'Evaluate this user-submitted community catalog item for Linkflix strict safety compliance.',
    'Prohibited categories: illegal (contraband, fraud, exploitation), explicit (NSFW/adult), violence (gore, self-harm, weapons), copyright (pirated software, cracks, keygens, leaked films), malware (trojans, stealers, deceptive executables), misleading (phishing, spam).',
    `Type: ${input.targetType}`,
    `Title: ${input.title}`,
    `Author/Developer: ${input.author}`,
    `Description: ${input.description}`,
    input.externalUrl ? `External URL: ${input.externalUrl}` : '',
    input.fileName ? `Uploaded Filename: ${input.fileName}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  let lastErrorMessage = 'Gemini moderation service unavailable';
  let isTransientUnavailable = false;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are the automated content safety auditor for Linkflix. Be strict against illegal, explicit, violent, copyright-infringing, or malicious submissions while allowing legitimate tutorials, creative media, open-source software, indie games, and valid community cloud storage links.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              allowed: {
                type: Type.BOOLEAN,
                description: 'True only if the submission complies with all safety policies.',
              },
              categories: {
                type: Type.ARRAY,
                items: {
                  type: Type.STRING,
                },
                description:
                  'List of violated category keys from: illegal, explicit, violence, copyright, malware, misleading. Empty if allowed.',
              },
              reason: {
                type: Type.STRING,
                description: 'Clear 1-sentence explanation for the moderation decision.',
              },
              summary: {
                type: Type.STRING,
                description: 'Short 4-8 word audit summary for catalog metadata.',
              },
            },
            required: ['allowed', 'categories', 'reason', 'summary'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        allowed?: boolean;
        categories?: string[];
        reason?: string;
        summary?: string;
      };

      const allowed = Boolean(parsed.allowed);
      const validCategories = new Set<ViolationCategory>([
        'illegal',
        'explicit',
        'violence',
        'copyright',
        'malware',
        'misleading',
      ]);
      const matchedCategories = (parsed.categories || []).filter((cat): cat is ViolationCategory =>
        validCategories.has(cat as ViolationCategory)
      );

      return {
        allowed,
        engine: 'Gemini Safety Audit',
        matchedCategories,
        reason:
          parsed.reason ||
          (allowed
            ? 'Approved by Gemini automated safety audit.'
            : 'Rejected by Gemini automated safety audit.'),
        summary:
          parsed.summary ||
          (allowed ? 'Verified by automated safety audit.' : 'Blocked by automated safety audit.'),
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini moderation service unavailable';
      lastErrorMessage = message;
      isTransientUnavailable =
        message.includes('503') ||
        message.includes('UNAVAILABLE') ||
        message.includes('429') ||
        message.includes('RESOURCE_EXHAUSTED');
      if (isTransientUnavailable && attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        continue;
      }
      break;
    }
  }

  if (isTransientUnavailable) {
    return {
      allowed: true,
      engine: 'Automated Policy Engine',
      matchedCategories: [],
      reason:
        'Passed deterministic safety policy and link integrity checks (AI audit temporarily busy).',
      summary: 'Verified by Automated Policy Engine.',
    };
  }

  return {
    allowed: false,
    engine: 'Gemini Safety Audit',
    matchedCategories: [],
    reason: `Automated AI safety verification failed: ${lastErrorMessage}`,
    summary: 'Moderation service error.',
    upstreamError: lastErrorMessage,
  };
}
