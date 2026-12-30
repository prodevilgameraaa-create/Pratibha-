export const OFFICIAL_BUSINESS_NAME = 'PRATIBHA Team';
export const OFFICIAL_BUSINESS_EMAIL = 'prodevilgamer.aaa@gmail.com';
export const OFFICIAL_BUSINESS_MAILTO = `mailto:${OFFICIAL_BUSINESS_EMAIL}`;
export const OFFICIAL_BUSINESS_REPLY_TO = `"${OFFICIAL_BUSINESS_NAME}" <${OFFICIAL_BUSINESS_EMAIL}>`;

export function buildBusinessMailtoHref(subject?: string, body?: string): string {
  const params = new URLSearchParams();
  if (subject?.trim()) params.set('subject', subject.trim());
  if (body?.trim()) params.set('body', body.trim());
  const query = params.toString();
  return query ? `${OFFICIAL_BUSINESS_MAILTO}?${query}` : OFFICIAL_BUSINESS_MAILTO;
}

export const BUSINESS_POLICY_LINKS = [
  { label: 'Contact Us', to: '/contact' },
  { label: 'Privacy Policy', to: '/privacy' },
  { label: 'Terms & Conditions', to: '/terms' },
  { label: 'Refund & Cancellation', to: '/refund' },
] as const;
