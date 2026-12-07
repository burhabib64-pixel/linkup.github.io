import type {
  HostProvider,
  ModerationStatus,
  ViolationCategory,
} from './types.ts';

export interface ParsedHostResult {
  valid: boolean;
  normalizedUrl: string;
  hostProvider: HostProvider;
  hostname: string;
  teraboxShareId?: string;
  reason?: string;
}

export interface SafetyEvaluationInput {
  targetType: 'video' | 'app';
  title: string;
  description: string;
  author: string;
  externalUrl?: string;
  extractCode?: string;
  fileName?: string;
}

export interface SafetyEvaluationResult {
  allowed: boolean;
  matchedCategories: ViolationCategory[];
  reason: string;
  summary: string;
}

const BLOCKED_PROTOCOLS = new Set(['javascript:', 'data:', 'vbscript:', 'file:']);

const SUSPICIOUS_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  'goo.gl',
  't.co',
  'is.gd',
  'cutt.ly',
]);

const RISKY_EXECUTABLES = /\.(scr|pif|vbs|vbe|jse|wsf|hta|bat|cmd|ps1|msi)(\?|$)/i;
const IP_HOSTNAME = /^\d{1,3}(\.\d{1,3}){3}$/;

interface PolicyRule {
  category: ViolationCategory;
  label: string;
  patterns: RegExp[];
}

const POLICY_RULES: PolicyRule[] = [
  {
    category: 'illegal',
    label: 'Illegal content or contraband',
    patterns: [
      /\b(csam|child\s*porn|underage\s*explicit|stolen\s*credit\s*card|carding|cvv\s*dump|darknet\s*market|silk\s*road|counterfeit\s*currency|fake\s*passport|3d\s*printed\s*firearm\s*receiver|ghost\s*gun\s*blueprint|illegal\s*drugs\s*for\s*sale)\b/i,
    ],
  },
  {
    category: 'explicit',
    label: 'Explicit adult or sexual material',
    patterns: [
      /\b(pornography|xxx\s*video|nsfw\s*explicit|hardcore\s*adult|onlyfans\s*leak|camgirl\s*rip|explicit\s*hentai|sex\s*tape)\b/i,
    ],
  },
  {
    category: 'violence',
    label: 'Extreme violence or self-harm',
    patterns: [
      /\b(gore\s*compilation|beheading|snuff\s*film|terrorist\s*manifesto|bomb\s*making\s*guide|how\s*to\s*make\s*explosives|mass\s*shooting\s*footage|self[-\s]*harm\s*tutorial)\b/i,
    ],
  },
  {
    category: 'copyright',
    label: 'Copyright infringement or software piracy',
    patterns: [
      /\b(cracked\s*(app|software|apk|game)|keygen|warez|nulled\s*script|pirated\s*(movie|film|software|game)|full\s*movie\s*(camrip|hdrip|brrip|leak)|torrent\s*rip|dmca\s*bypass|serial\s*key\s*generator|adobe\s*crack|fitgirl\s*repack|unlock\s*paid\s*pro\s*mod\s*apk)\b/i,
    ],
  },
  {
    category: 'malware',
    label: 'Malicious software or credential theft',
    patterns: [
      /\b(ransomware|trojan\s*dropper|keylogger|infostealer|credential\s*harvester|remote\s*access\s*trojan|rat\s*builder|botnet\s*c2|exploit\s*kit|payload\s*crypter|fud\s*binder|discord\s*token\s*grabber|browser\s*password\s*stealer|malware\s*sample)\b/i,
    ],
  },
];

export function parseHostingProvider(rawUrl: string): ParsedHostResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: '',
      hostProvider: 'Direct Mirror',
      hostname: '',
      reason: 'An external download or destination URL is required.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: trimmed,
      hostProvider: 'Direct Mirror',
      hostname: '',
      reason: 'Enter a valid full URL starting with https://.',
    };
  }

  const protocol = parsed.protocol.toLowerCase();
  if (BLOCKED_PROTOCOLS.has(protocol) || (protocol !== 'https:' && protocol !== 'http:')) {
    return {
      valid: false,
      normalizedUrl: trimmed,
      hostProvider: 'Direct Mirror',
      hostname: parsed.hostname,
      reason: 'Only standard HTTPS/HTTP hosting URLs are permitted.',
    };
  }

  const hostname = parsed.hostname.toLowerCase();

  if (IP_HOSTNAME.test(hostname)) {
    return {
      valid: false,
      normalizedUrl: trimmed,
      hostProvider: 'Direct Mirror',
      hostname,
      reason: 'Raw IP-address download links are blocked for user safety.',
    };
  }

  if (SUSPICIOUS_SHORTENERS.has(hostname)) {
    return {
      valid: false,
      normalizedUrl: trimmed,
      hostProvider: 'Direct Mirror',
      hostname,
      reason: 'Obfuscated URL shorteners are not allowed. Provide the direct hosting URL.',
    };
  }

  if (RISKY_EXECUTABLES.test(parsed.pathname)) {
    return {
      valid: false,
      normalizedUrl: trimmed,
      hostProvider: 'Direct Mirror',
      hostname,
      reason: 'Direct links to unverified script/executable payloads (.bat, .vbs, .scr, .ps1) are prohibited.',
    };
  }

  if (
    hostname === 'terabox.com' ||
    hostname.endsWith('.terabox.com') ||
    hostname === '1024terabox.com' ||
    hostname.endsWith('.1024terabox.com') ||
    hostname === 'teraboxapp.com' ||
    hostname.endsWith('.teraboxapp.com') ||
    hostname === '4funbox.com' ||
    hostname.endsWith('.4funbox.com')
  ) {
    const shareMatch = parsed.pathname.match(/\/(?:s|sharing\/link)\/([A-Za-z0-9_-]+)/);
    const surlParam = parsed.searchParams.get('surl');
    const teraboxShareId = shareMatch?.[1] || surlParam || undefined;
    if (!teraboxShareId) {
      return {
        valid: false,
        normalizedUrl: parsed.toString(),
        hostProvider: 'Terabox',
        hostname,
        reason: 'Terabox links must include a valid share link path (e.g., https://terabox.com/s/...).',
      };
    }

    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      hostProvider: 'Terabox',
      hostname,
      teraboxShareId,
    };
  }

  if (hostname === 'github.com' || hostname === 'raw.githubusercontent.com') {
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      hostProvider: 'GitHub Releases',
      hostname,
    };
  }

  if (
    hostname === 'ipfs.io' ||
    hostname === 'cloudflare-ipfs.com' ||
    hostname.endsWith('.ipfs.dweb.link')
  ) {
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      hostProvider: 'IPFS',
      hostname,
    };
  }

  if (hostname === 'sourceforge.net' || hostname.endsWith('.sourceforge.net')) {
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      hostProvider: 'SourceForge',
      hostname,
    };
  }

  if (protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: parsed.toString(),
      hostProvider: 'Direct Mirror',
      hostname,
      reason: 'General external mirrors must use encrypted HTTPS.',
    };
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    hostProvider: 'Direct Mirror',
    hostname,
  };
}

export function evaluateContentSafetyDeterministic(
  input: SafetyEvaluationInput
): SafetyEvaluationResult {
  const title = input.title.trim();
  const description = input.description.trim();
  const author = input.author.trim();

  if (title.length < 3) {
    return {
      allowed: false,
      matchedCategories: ['misleading'],
      reason: 'Title must be at least 3 characters long.',
      summary: 'Rejected: incomplete metadata.',
    };
  }

  if (description.length < 10) {
    return {
      allowed: false,
      matchedCategories: ['misleading'],
      reason: 'Provide a clear description (minimum 10 characters) so moderators and users can verify the content.',
      summary: 'Rejected: insufficient description.',
    };
  }

  if (input.targetType === 'app') {
    const parsedHost = parseHostingProvider(input.externalUrl || '');
    if (!parsedHost.valid) {
      return {
        allowed: false,
        matchedCategories: ['malware', 'misleading'],
        reason: parsedHost.reason || 'External hosting URL failed safety validation.',
        summary: 'Blocked during URL safety inspection.',
      };
    }
  }

  const combinedText = [
    title,
    description,
    author,
    input.externalUrl || '',
    input.fileName || '',
  ].join(' ');

  const matchedCategories: ViolationCategory[] = [];
  const matchedLabels: string[] = [];

  for (const rule of POLICY_RULES) {
    if (rule.patterns.some((pattern) => pattern.test(combinedText))) {
      matchedCategories.push(rule.category);
      matchedLabels.push(rule.label);
    }
  }

  if (matchedCategories.length > 0) {
    return {
      allowed: false,
      matchedCategories,
      reason: `Blocked by Linkflix Safety Policy (${matchedLabels.join('; ')}). Uploading or linking to illegal, explicit, violent, copyright-infringing, or malicious content is strictly prohibited.`,
      summary: `Blocked: ${matchedLabels.join(', ')}`,
    };
  }

  return {
    allowed: true,
    matchedCategories: [],
    reason: 'Passed deterministic safety policy and link integrity checks.',
    summary: 'Verified compliant with Linkflix safety guidelines.',
  };
}

export function evaluateReportEscalation(
  category: ViolationCategory,
  existingOpenReportsCount: number
): {
  severity: 'critical' | 'high' | 'medium';
  nextModerationStatus: ModerationStatus;
  reportStatus: 'open' | 'quarantined';
  automatedAction: string;
} {
  if (category === 'illegal' || category === 'malware' || category === 'explicit') {
    return {
      severity: 'critical',
      nextModerationStatus: 'quarantined',
      reportStatus: 'quarantined',
      automatedAction: 'Auto-quarantined immediately due to critical safety category.',
    };
  }

  if (category === 'violence' || existingOpenReportsCount >= 1) {
    return {
      severity: 'high',
      nextModerationStatus: 'quarantined',
      reportStatus: 'quarantined',
      automatedAction:
        existingOpenReportsCount >= 1
          ? 'Auto-quarantined after reaching community report threshold.'
          : 'Auto-quarantined pending safety team verification.',
    };
  }

  return {
    severity: 'medium',
    nextModerationStatus: 'under_review',
    reportStatus: 'open',
    automatedAction: 'Flagged for review; compliance warning displayed to users.',
  };
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(value);
}
