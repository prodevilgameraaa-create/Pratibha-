import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildInactivityReminderCopy,
  computeRatePercent,
  evaluateChannelDelivery,
  evaluateInactivityTier,
  isBlockedByReminderFrequency,
  isSafeInAppTargetUrl,
  isWithinQuietHours,
  validateAnnouncementInput,
  validatePulsePreferencesInput,
} from './pulseRules.ts';

const BASE_PREFS = {
  remindersEnabled: true,
  inAppEnabled: true,
  pushEnabled: true,
  emailEnabled: true,
  learningEnabled: true,
  achievementEnabled: true,
  promotionalEnabled: true,
  subscriptionEnabled: true,
  quietHoursEnabled: true,
  quietStart: '22:00',
  quietEnd: '07:00',
  timezone: 'Asia/Kolkata',
  unsubscribedEmail: false,
};

test('evaluateInactivityTier identifies 2-day, 5-day, and 7-day thresholds and resets after activity', () => {
  const now = '2026-12-24T10:00:00.000Z';
  assert.equal(evaluateInactivityTier('2026-12-23T12:00:00.000Z', now), null); // ~22h ago
  assert.equal(evaluateInactivityTier('2026-12-22T11:00:00.000Z', now), null); // 47h ago
  assert.equal(evaluateInactivityTier('2026-12-22T10:00:00.000Z', now), 2); // exact 48h
  assert.equal(evaluateInactivityTier('2026-12-20T09:00:00.000Z', now), 2); // ~4d
  assert.equal(evaluateInactivityTier('2026-12-19T10:00:00.000Z', now), 5); // exact 5d
  assert.equal(evaluateInactivityTier('2026-12-17T11:00:00.000Z', now), 5); // ~6d23h
  assert.equal(evaluateInactivityTier('2026-12-17T10:00:00.000Z', now), 7); // exact 7d
  assert.equal(evaluateInactivityTier('2026-12-10T00:00:00.000Z', now), 7); // 14d
  // After returning now, timer resets -> null
  assert.equal(evaluateInactivityTier(now, now), null);
});

test('isWithinQuietHours respects user local timezone and cross-midnight ranges', () => {
  // 2026-12-24T17:30:00.000Z == 23:00 IST (inside 22:00-07:00 quiet hours)
  assert.equal(isWithinQuietHours('2026-12-24T17:30:00.000Z', 'Asia/Kolkata', true, '22:00', '07:00'), true);
  // 2026-12-24T00:30:00.000Z == 06:00 IST (inside quiet hours)
  assert.equal(isWithinQuietHours('2026-12-24T00:30:00.000Z', 'Asia/Kolkata', true, '22:00', '07:00'), true);
  // 2026-12-24T03:30:00.000Z == 09:00 IST (outside quiet hours)
  assert.equal(isWithinQuietHours('2026-12-24T03:30:00.000Z', 'Asia/Kolkata', true, '22:00', '07:00'), false);
  // Same UTC time 17:30Z in London is 17:30 GMT (outside 22:00-07:00)
  assert.equal(isWithinQuietHours('2026-12-24T17:30:00.000Z', 'Europe/London', true, '22:00', '07:00'), false);
  // Disabled quiet hours never block
  assert.equal(isWithinQuietHours('2026-12-24T17:30:00.000Z', 'Asia/Kolkata', false, '22:00', '07:00'), false);
});

test('isBlockedByReminderFrequency enforces max 1 inactivity reminder per day and weekly cadence', () => {
  const now = '2026-12-24T10:00:00.000Z';
  assert.equal(isBlockedByReminderFrequency({ frequency: 'smart', lastReminderSentAtIso: null, nowIso: now }), false);
  assert.equal(isBlockedByReminderFrequency({ frequency: 'smart', lastReminderSentAtIso: '2026-12-24T01:00:00.000Z', nowIso: now }), true);
  assert.equal(isBlockedByReminderFrequency({ frequency: 'daily', lastReminderSentAtIso: '2026-12-23T12:00:00.000Z', nowIso: now }), true);
  assert.equal(isBlockedByReminderFrequency({ frequency: 'daily', lastReminderSentAtIso: '2026-12-23T09:00:00.000Z', nowIso: now }), false);
  assert.equal(isBlockedByReminderFrequency({ frequency: 'weekly', lastReminderSentAtIso: '2026-12-20T09:00:00.000Z', nowIso: now }), true);
  assert.equal(isBlockedByReminderFrequency({ frequency: 'weekly', lastReminderSentAtIso: '2026-12-16T09:00:00.000Z', nowIso: now }), false);
});

test('evaluateChannelDelivery enforces opt-outs, unsubscribe, quiet hours, and critical transactional overrides', () => {
  const quietUtc = '2026-12-24T17:30:00.000Z'; // 23:00 IST
  const dayUtc = '2026-12-24T06:00:00.000Z'; // 11:30 IST

  // Quiet hours block push/email reminders, allow in-app
  assert.equal(evaluateChannelDelivery({ prefs: BASE_PREFS, category: 'reminder', channel: 'in_app', nowIso: quietUtc }).allow, true);
  assert.deepEqual(evaluateChannelDelivery({ prefs: BASE_PREFS, category: 'reminder', channel: 'push', nowIso: quietUtc }), { allow: false, reason: 'QUIET_HOURS' });
  assert.deepEqual(evaluateChannelDelivery({ prefs: BASE_PREFS, category: 'announcement', channel: 'email', nowIso: quietUtc }), { allow: false, reason: 'QUIET_HOURS' });

  // Unsubscribed email blocks announcements, still allows critical transactional receipts
  const unsubPrefs = { ...BASE_PREFS, unsubscribedEmail: true };
  assert.deepEqual(evaluateChannelDelivery({ prefs: unsubPrefs, category: 'announcement', channel: 'email', nowIso: dayUtc }), { allow: false, reason: 'EMAIL_UNSUBSCRIBED' });
  assert.equal(evaluateChannelDelivery({ prefs: unsubPrefs, category: 'subscription', channel: 'email', nowIso: dayUtc, isCriticalTransactional: true }).allow, true);

  // Promotional opt-out blocks announcements but not achievements
  const noPromo = { ...BASE_PREFS, promotionalEnabled: false };
  assert.deepEqual(evaluateChannelDelivery({ prefs: noPromo, category: 'announcement', channel: 'in_app', nowIso: dayUtc }), { allow: false, reason: 'CATEGORY_DISABLED' });
  assert.equal(evaluateChannelDelivery({ prefs: noPromo, category: 'achievement', channel: 'in_app', nowIso: dayUtc }).allow, true);
});

test('buildInactivityReminderCopy uses calm non-guilt tone and only real data', () => {
  const t2 = buildInactivityReminderCopy({ tier: 2, displayName: 'Aarav Sharma', activeSkillTitle: 'Canva Poster Design' });
  assert.ok(t2.body.includes('Aarav'));
  assert.ok(t2.body.includes('Canva Poster Design'));
  assert.ok(!/hurry|last chance|losing your streak|fail/i.test(t2.title + t2.body));

  const t5 = buildInactivityReminderCopy({ tier: 5, unfinishedMissionTitle: 'Create Event Poster' });
  assert.ok(t5.title.includes('Create Event Poster'));
  assert.equal(t5.targetUrl, '/missions');

  const t7NoProj = buildInactivityReminderCopy({ tier: 7 });
  assert.ok(!t7NoProj.body.includes('undefined'));
  assert.ok(!t7NoProj.body.includes('null'));
});

test('validation helpers block unsafe URLs, invalid time zones, and malformed announcements', () => {
  assert.equal(isSafeInAppTargetUrl('/missions'), '/missions');
  assert.equal(isSafeInAppTargetUrl('/earning-roadmap/canva'), '/earning-roadmap/canva');
  assert.equal(isSafeInAppTargetUrl('javascript:alert(1)'), null);
  assert.equal(isSafeInAppTargetUrl('//evil.example/phish'), null);
  assert.equal(isSafeInAppTargetUrl('https://evil.example'), null);

  assert.equal(validatePulsePreferencesInput({ timezone: 'Asia/Kolkata', quietStart: '23:30' }).ok, true);
  assert.equal(validatePulsePreferencesInput({ timezone: 'Mars/Olympus' }).ok, false);
  assert.equal(validatePulsePreferencesInput({ quietStart: '25:99' }).ok, false);

  assert.equal(validateAnnouncementInput({
    title: 'New Skill Challenge',
    body: 'Explore the new weekend practice challenge inside your skill path.',
    category: 'challenge',
    audience: 'all',
    targetUrl: '/missions',
  }).ok, true);
  assert.equal(validateAnnouncementInput({
    title: 'Hi',
    body: 'Too short',
  }).ok, false);
  assert.equal(validateAnnouncementInput({
    title: 'Valid title',
    body: 'Valid message body here.',
    targetUrl: 'https://evil.example',
  }).ok, false);

  assert.equal(computeRatePercent(25, 100), 25);
  assert.equal(computeRatePercent(0, 0), 0);
});
