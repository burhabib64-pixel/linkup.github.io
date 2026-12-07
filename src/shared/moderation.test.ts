import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateContentSafetyDeterministic,
  evaluateReportEscalation,
  formatCompactNumber,
  parseHostingProvider,
} from './moderation.ts';

test('parseHostingProvider detects Terabox share links and extracts share ID', () => {
  const result = parseHostingProvider('https://terabox.com/s/1AbCdEfGhIjKlMnOp');
  assert.equal(result.valid, true);
  assert.equal(result.hostProvider, 'Terabox');
  assert.equal(result.teraboxShareId, '1AbCdEfGhIjKlMnOp');

  const altHost = parseHostingProvider('https://1024terabox.com/sharing/link?surl=XyZ987');
  assert.equal(altHost.valid, true);
  assert.equal(altHost.hostProvider, 'Terabox');
  assert.equal(altHost.teraboxShareId, 'XyZ987');
});

test('parseHostingProvider rejects unsafe URLs, shorteners, raw IPs, and risky scripts', () => {
  assert.equal(parseHostingProvider('javascript:alert(1)').valid, false);
  assert.equal(parseHostingProvider('https://bit.ly/something').valid, false);
  assert.equal(parseHostingProvider('https://192.168.1.10/payload.zip').valid, false);
  assert.equal(parseHostingProvider('https://example.com/install.bat').valid, false);
  assert.equal(parseHostingProvider('https://terabox.com/about').valid, false);
});

test('evaluateContentSafetyDeterministic allows legitimate open-source and creator submissions', () => {
  const videoSafe = evaluateContentSafetyDeterministic({
    targetType: 'video',
    title: 'Modular Synth Clock Divider Tutorial',
    description: 'Step-by-step walkthrough on building rhythmic polyrhythm patches using open hardware.',
    author: 'Audio Lab',
  });
  assert.equal(videoSafe.allowed, true);
  assert.deepEqual(videoSafe.matchedCategories, []);

  const appSafe = evaluateContentSafetyDeterministic({
    targetType: 'app',
    title: 'Krita Brush Archive Bundle',
    description: 'Community-contributed digital painting brushes hosted on Terabox for artists.',
    author: 'Brush Collective',
    externalUrl: 'https://terabox.com/s/1KritaBrushArchive2026',
  });
  assert.equal(appSafe.allowed, true);
});

test('evaluateContentSafetyDeterministic blocks piracy, malware, explicit, violence, and illegal terms', () => {
  const piracy = evaluateContentSafetyDeterministic({
    targetType: 'app',
    title: 'Photoshop Cracked App + Keygen',
    description: 'Download full cracked software with serial key generator.',
    author: 'Anon',
    externalUrl: 'https://terabox.com/s/1FakePiracyLink',
  });
  assert.equal(piracy.allowed, false);
  assert.ok(piracy.matchedCategories.includes('copyright'));

  const malware = evaluateContentSafetyDeterministic({
    targetType: 'app',
    title: 'System Booster Utility',
    description: 'Includes hidden keylogger and discord token grabber builder.',
    author: 'BadActor',
    externalUrl: 'https://github.com/example/release',
  });
  assert.equal(malware.allowed, false);
  assert.ok(malware.matchedCategories.includes('malware'));

  const explicit = evaluateContentSafetyDeterministic({
    targetType: 'video',
    title: 'Leaked Video Pack',
    description: 'Explicit hardcore adult compilation upload.',
    author: 'Anon',
  });
  assert.equal(explicit.allowed, false);
  assert.ok(explicit.matchedCategories.includes('explicit'));
});

test('evaluateReportEscalation quarantines critical reports immediately and escalates repeat reports', () => {
  const malwareReport = evaluateReportEscalation('malware', 0);
  assert.equal(malwareReport.nextModerationStatus, 'quarantined');
  assert.equal(malwareReport.severity, 'critical');

  const firstMisleading = evaluateReportEscalation('misleading', 0);
  assert.equal(firstMisleading.nextModerationStatus, 'under_review');

  const secondMisleading = evaluateReportEscalation('misleading', 1);
  assert.equal(secondMisleading.nextModerationStatus, 'quarantined');
});

test('formatCompactNumber formats counts cleanly', () => {
  assert.equal(formatCompactNumber(850), '850');
  assert.equal(formatCompactNumber(14200), '14.2K');
  assert.equal(formatCompactNumber(2000000), '2M');
});
