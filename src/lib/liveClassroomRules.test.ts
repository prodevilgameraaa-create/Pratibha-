import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canParticipantEnableCamera,
  canParticipantSendChat,
  canParticipantSpeak,
  checkClassroomAccess,
  formatSessionElapsed,
  sanitizePublicParticipantName,
  sortRaisedHandsQueue,
  validateChatMessageText,
} from './liveClassroomRules.ts';

test('checkClassroomAccess grants host to verified owner without Pro subscription and blocks free/guest/removed users', () => {
  const owner = checkClassroomAccess({
    isAuthenticated: true,
    userRole: 'owner',
    isExclusiveOwner: true,
    hasActiveProSubscription: false,
    isRemovedFromSession: false,
    isDeniedFromSession: false,
  });
  assert.equal(owner.allowed, true);
  if (owner.allowed) assert.equal(owner.role, 'host');

  const proMember = checkClassroomAccess({
    isAuthenticated: true,
    userRole: 'student',
    isExclusiveOwner: false,
    hasActiveProSubscription: true,
    isRemovedFromSession: false,
    isDeniedFromSession: false,
  });
  assert.equal(proMember.allowed, true);
  if (proMember.allowed) assert.equal(proMember.role, 'participant');

  const freeUser = checkClassroomAccess({
    isAuthenticated: true,
    userRole: 'student',
    isExclusiveOwner: false,
    hasActiveProSubscription: false,
    isRemovedFromSession: false,
    isDeniedFromSession: false,
  });
  assert.equal(freeUser.allowed, false);
  if (!freeUser.allowed) assert.equal(freeUser.code, 'PRO_SUBSCRIPTION_REQUIRED');

  const removedPro = checkClassroomAccess({
    isAuthenticated: true,
    userRole: 'student',
    isExclusiveOwner: false,
    hasActiveProSubscription: true,
    isRemovedFromSession: true,
    isDeniedFromSession: false,
  });
  assert.equal(removedPro.allowed, false);
  if (!removedPro.allowed) assert.equal(removedPro.code, 'PARTICIPANT_REMOVED');

  const guest = checkClassroomAccess({
    isAuthenticated: false,
    userRole: null,
    isExclusiveOwner: false,
    hasActiveProSubscription: true,
    isRemovedFromSession: false,
    isDeniedFromSession: false,
  });
  assert.equal(guest.allowed, false);
  if (!guest.allowed) assert.equal(guest.code, 'UNAUTHENTICATED');
});

test('microphone mute and chat mute operate strictly independently', () => {
  const mutedMicParticipant = {
    role: 'participant' as const,
    admittedStatus: 'admitted' as const,
    micMutedByHost: true,
    canSpeakOverride: false,
    chatMutedPermanently: false,
    chatMutedUntil: null,
  };

  // Muted mic cannot speak, CAN still chat
  assert.equal(
    canParticipantSpeak({
      participant: mutedMicParticipant,
      settings: { allowSelfUnmute: true },
    }).allowed,
    false,
  );
  assert.equal(
    canParticipantSendChat({
      participant: mutedMicParticipant,
      settings: { chatMode: 'everyone' },
    }).allowed,
    true,
  );

  // Muted chat cannot chat, CAN still speak
  const mutedChatParticipant = {
    role: 'participant' as const,
    admittedStatus: 'admitted' as const,
    micMutedByHost: false,
    canSpeakOverride: false,
    chatMutedPermanently: true,
    chatMutedUntil: null,
  };
  assert.equal(
    canParticipantSendChat({
      participant: mutedChatParticipant,
      settings: { chatMode: 'everyone' },
    }).allowed,
    false,
  );
  assert.equal(
    canParticipantSpeak({
      participant: mutedChatParticipant,
      settings: { allowSelfUnmute: true },
    }).allowed,
    true,
  );
});

test('host inviting raised-hand participant overrides mic lock cleanly', () => {
  const p = {
    role: 'participant' as const,
    admittedStatus: 'admitted' as const,
    micMutedByHost: true,
    canSpeakOverride: true,
  };
  assert.equal(
    canParticipantSpeak({ participant: p, settings: { allowSelfUnmute: false } }).allowed,
    true,
  );
});

test('camera restrictions and chat modes enforce server permissions', () => {
  assert.equal(
    canParticipantEnableCamera({
      participant: { role: 'participant', admittedStatus: 'admitted', cameraRestricted: false },
      settings: { allowParticipantCamera: false },
    }).allowed,
    false,
  );
  assert.equal(
    canParticipantEnableCamera({
      participant: { role: 'participant', admittedStatus: 'admitted', cameraRestricted: true },
      settings: { allowParticipantCamera: true },
    }).allowed,
    false,
  );
  assert.equal(
    canParticipantSendChat({
      participant: {
        role: 'participant',
        admittedStatus: 'admitted',
        chatMutedPermanently: false,
        chatMutedUntil: null,
      },
      settings: { chatMode: 'host_only' },
    }).allowed,
    false,
  );
  assert.equal(
    canParticipantSendChat({
      participant: {
        role: 'moderator',
        admittedStatus: 'admitted',
        chatMutedPermanently: false,
        chatMutedUntil: null,
      },
      settings: { chatMode: 'host_only' },
    }).allowed,
    true,
  );
});

test('sortRaisedHandsQueue orders by exact raised timestamp', () => {
  const sorted = sortRaisedHandsQueue([
    { displayName: 'Zoya', handRaised: true, handRaisedAt: '2026-12-18T10:02:00.000Z' },
    { displayName: 'Aarav', handRaised: true, handRaisedAt: '2026-12-18T10:00:30.000Z' },
    { displayName: 'Offline', handRaised: false, handRaisedAt: '2026-12-18T09:00:00.000Z' },
  ]);
  assert.deepEqual(
    sorted.map((x) => x.displayName),
    ['Aarav', 'Zoya'],
  );
});

test('sanitizePublicParticipantName & validateChatMessageText strip/block emails, phone numbers, and URLs', () => {
  assert.equal(sanitizePublicParticipantName('ananya.sharma@gmail.com'), 'ananya.sharma');
  assert.equal(sanitizePublicParticipantName('Call +91 98765 43210'), 'Call');
  assert.equal(validateChatMessageText('How do I deploy my site?').ok, true);
  assert.equal(validateChatMessageText('Message me at test@example.com').ok, false);
  assert.equal(validateChatMessageText('My number is 9876543210').ok, false);
  assert.equal(validateChatMessageText('Visit https://spam.example.com').ok, false);
});

test('formatSessionElapsed formats minutes and hours cleanly', () => {
  const start = '2026-12-18T10:00:00.000Z';
  assert.equal(formatSessionElapsed(start, Date.parse('2026-12-18T10:05:09.000Z')), '05:09');
  assert.equal(formatSessionElapsed(start, Date.parse('2026-12-18T11:02:03.000Z')), '01:02:03');
});
