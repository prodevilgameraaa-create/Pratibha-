import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DIRECT_PAYMENT_POLICY_NOTICE,
  buildPaymentEvidenceAdvisoryFlags,
  detectContactInfoInMessage,
  inspectBufferSignatureSafety,
  inspectFileNameSafety,
  isFinalDeliveryCommand,
} from './directMarketplaceRules.ts';

test('DIRECT_PAYMENT_POLICY_NOTICE clearly states PRATIBHA does not process or guarantee payments', () => {
  assert.match(DIRECT_PAYMENT_POLICY_NOTICE, /does not collect, hold, verify or guarantee payments/i);
  assert.match(DIRECT_PAYMENT_POLICY_NOTICE, /screenshots/i);
  assert.match(DIRECT_PAYMENT_POLICY_NOTICE, /own risk/i);
});

test('isFinalDeliveryCommand detects /final command cleanly', () => {
  assert.equal(isFinalDeliveryCommand('/final'), true);
  assert.equal(isFinalDeliveryCommand('  /FINAL ready '), true);
  assert.equal(isFinalDeliveryCommand('Here is the /final version'), false);
  assert.equal(isFinalDeliveryCommand('/finalize'), false);
});

test('detectContactInfoInMessage flags emails, phone numbers, UPI IDs, and external links', () => {
  assert.equal(detectContactInfoInMessage('Hey! Can we adjust the colors?').hasContactInfo, false);
  assert.equal(detectContactInfoInMessage('Email me at user@example.com').hasContactInfo, true);
  assert.equal(detectContactInfoInMessage('Call +91 98765 43210').hasContactInfo, true);
  assert.equal(detectContactInfoInMessage('Pay via rahul@oksbi').hasContactInfo, true);
  assert.equal(detectContactInfoInMessage('Message on wa.me/919876543210').hasContactInfo, true);
});

test('inspectFileNameSafety blocks executable extensions and double extensions', () => {
  assert.equal(inspectFileNameSafety('malware.exe').ok, false);
  assert.equal(inspectFileNameSafety('script.ps1').ok, false);
  assert.equal(inspectFileNameSafety('page.html').ok, false);
  assert.equal(inspectFileNameSafety('vector.svg').ok, false);
  assert.equal(inspectFileNameSafety('invoice.pdf.exe').ok, false);
  assert.equal(inspectFileNameSafety('trojan.exe.pdf').ok, false);
  assert.equal(inspectFileNameSafety('presentation-final.pptx').ok, true);
  assert.equal(inspectFileNameSafety('handbook_v1.pdf').ok, true);
});

test('inspectBufferSignatureSafety catches MZ executables, EICAR test virus, mismatches, and accepts valid PNG/PDF', () => {
  const mzBuf = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
  assert.equal(
    inspectBufferSignatureSafety({ buffer: mzBuf, extension: '.pdf', declaredMime: 'application/pdf' }).suspicious,
    true,
  );

  const eicar = Buffer.from('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*');
  const eicarRes = inspectBufferSignatureSafety({ buffer: eicar, extension: '.txt', declaredMime: 'text/plain' });
  assert.equal(eicarRes.suspicious, true);
  assert.equal(eicarRes.detectedType, 'eicar-test');

  const fakePng = Buffer.from('not a png at all');
  assert.equal(
    inspectBufferSignatureSafety({ buffer: fakePng, extension: '.png', declaredMime: 'image/png' }).suspicious,
    true,
  );

  const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  assert.equal(
    inspectBufferSignatureSafety({ buffer: validPng, extension: '.png', declaredMime: 'image/png' }).suspicious,
    false,
  );

  const validPdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj');
  assert.equal(
    inspectBufferSignatureSafety({ buffer: validPdf, extension: '.pdf', declaredMime: 'application/pdf' }).suspicious,
    false,
  );
});

test('buildPaymentEvidenceAdvisoryFlags highlights duplicates, tiny files, and quarantine warnings', () => {
  const flags = buildPaymentEvidenceAdvisoryFlags({
    sizeBytes: 1200,
    isDuplicateHash: true,
    scanStatus: 'quarantined',
    note: 'sample test screenshot',
  });
  assert.equal(flags.length, 4);
});
