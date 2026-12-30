import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeConstellation2DNodeDepth,
  computeDashboardOrbitMetrics,
  computeEarningsChartBars,
  computePointerTilt,
  shouldShowCinematicIntro,
} from './visualStateRules';

test('shouldShowCinematicIntro shows only on first visit unless bypassed or forced', () => {
  assert.equal(
    shouldShowCinematicIntro({ search: '', hasSeenStored: false, reducedMotion: false }),
    true,
  );
  assert.equal(
    shouldShowCinematicIntro({ search: '', hasSeenStored: true, reducedMotion: false }),
    false,
  );
  assert.equal(
    shouldShowCinematicIntro({ search: '?autostart=1', hasSeenStored: false, reducedMotion: false }),
    false,
  );
  assert.equal(
    shouldShowCinematicIntro({ search: '', hasSeenStored: false, reducedMotion: true }),
    false,
  );
  assert.equal(
    shouldShowCinematicIntro({ search: '?intro=1', hasSeenStored: true, reducedMotion: false }),
    true,
  );
});

test('computePointerTilt clamps values smoothly within maxTiltDeg', () => {
  const center = computePointerTilt(0, 0, 8);
  assert.deepEqual(center, { rotateX: 0, rotateY: 0, glareX: 50, glareY: 50 });

  const clamped = computePointerTilt(4, -5, 6);
  assert.equal(clamped.rotateY, 6);
  assert.equal(clamped.rotateX, 6);
  assert.equal(clamped.glareX, 100);
  assert.equal(clamped.glareY, 0);
});

test('computeDashboardOrbitMetrics reflects actual user completion without fake data', () => {
  const zero = computeDashboardOrbitMetrics(0, 14, 0, 0);
  assert.equal(zero.completionPercent, 0);
  assert.equal(zero.ringSegmentsLit, 0);

  const half = computeDashboardOrbitMetrics(7, 14, 3, 2);
  assert.equal(half.completionPercent, 50);
  assert.equal(half.ringSegmentsLit, 7);
  assert.ok(half.planetAtmosphereBoost > zero.planetAtmosphereBoost);
});

test('computeEarningsChartBars strictly separates received vs pending and never invents totals', () => {
  assert.deepEqual(computeEarningsChartBars([]), []);

  const bars = computeEarningsChartBars([
    {
      id: '1',
      amount: 1500,
      category: 'Poster Design',
      date: '2026-12-10',
      status: 'Received',
      description: 'Diwali flyer',
      createdAt: '2026-12-10T10:00:00Z',
    },
    {
      id: '2',
      amount: 500,
      category: 'Poster Design',
      date: '2026-12-12',
      status: 'Pending',
      description: 'Menu card',
      createdAt: '2026-12-12T10:00:00Z',
    },
  ]);

  assert.equal(bars.length, 1);
  assert.equal(bars[0].receivedInr, 1500);
  assert.equal(bars[0].pendingInr, 500);
  assert.equal(bars[0].receivedHeightPct, 100);
  assert.equal(bars[0].pendingHeightPct, 33);
});

test('computeConstellation2DNodeDepth elevates active/completed stars above projected floor shadows', () => {
  const active = computeConstellation2DNodeDepth(2, 14, 'Available', true);
  const completed = computeConstellation2DNodeDepth(0, 14, 'Completed', false);
  const locked = computeConstellation2DNodeDepth(10, 14, 'Locked', false);

  assert.ok(active.elevation > locked.elevation);
  assert.ok(completed.elevation > locked.elevation);
  assert.equal(active.cy + active.elevation, active.floorY);
  assert.ok(active.shadowRx > active.shadowRy);
  assert.ok(locked.cx > completed.cx);
});
