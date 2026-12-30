import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_INTRO_AUDIO_PREFS,
  clampIntroVolume,
  computeEffectiveAudioVolume,
  parseIntroAudioPrefs,
  serializeIntroAudioPrefs,
  shouldResyncAudioTime,
} from './introAudioRules.ts';

test('parseIntroAudioPrefs defaults safely to muted and strips invalid values', () => {
  assert.deepEqual(parseIntroAudioPrefs(null), DEFAULT_INTRO_AUDIO_PREFS);
  assert.deepEqual(parseIntroAudioPrefs('not-json'), DEFAULT_INTRO_AUDIO_PREFS);
  assert.deepEqual(parseIntroAudioPrefs(JSON.stringify({ muted: false, volume: 1.8 })), {
    muted: false,
    volume: 1,
  });
  assert.deepEqual(parseIntroAudioPrefs(JSON.stringify({ muted: true, volume: -0.4 })), {
    muted: true,
    volume: 0,
  });
});

test('serializeIntroAudioPrefs persists only minimal non-PII sound fields', () => {
  const raw = serializeIntroAudioPrefs({ muted: false, volume: 0.654 });
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  assert.deepEqual(Object.keys(parsed).sort(), ['muted', 'volume']);
  assert.equal(parsed.muted, false);
  assert.equal(parsed.volume, 0.65);
});

test('shouldResyncAudioTime and computeEffectiveAudioVolume enforce drift sync and mute state', () => {
  assert.equal(shouldResyncAudioTime(10.0, 10.12), false);
  assert.equal(shouldResyncAudioTime(10.0, 10.4), true);
  assert.equal(shouldResyncAudioTime(Number.NaN, 1.0), false);
  assert.equal(computeEffectiveAudioVolume(0.8, true), 0);
  assert.equal(computeEffectiveAudioVolume(0.8, false), 0.8);
  assert.equal(clampIntroVolume('bad'), DEFAULT_INTRO_AUDIO_PREFS.volume);
});
