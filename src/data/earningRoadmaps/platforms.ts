import type { VerifiedPlatform } from '../../lib/earningRoadmapRules';

/**
 * Verified platform & customer-channel intelligence catalog.
 *
 * All third-party marketplace age eligibility rules and fee structures reflect
 * official published platform policies checked in this workspace:
 *  - Fiverr: 13-17 only via parent/guardian-owned account; 20% flat seller fee.
 *  - Etsy: 13-17 under parent/guardian supervision & ownership; $0.20 listing + 6.5% transaction.
 *  - Upwork: Strictly 18+ only; variable 0%-15% freelancer service fee per contract.
 *  - Gumroad: 13+ (13-17 require linked legal guardian payouts); 10%+$0.50 direct or 30% Discover.
 *  - Amazon KDP: Strictly 18+ / age of majority (parent/guardian may publish minor's work);
 *    eBooks 70% (eligible price bands/territories) or 35%; print 60% minus printing costs.
 *
 * Zero fabricated policies, prices, or earning guarantees.
 */
export const VERIFIED_PLATFORMS: Record<string, VerifiedPlatform> = {
  fiverr: {
    id: 'fiverr',
    name: 'Fiverr',
    kind: 'marketplace',
    verificationStatus: 'official-policy-verified',
    lastVerifiedLabel: 'Official Terms & Fee Policy verified',
    whatItIs: 'Global service marketplace where freelancers list packaged services ("Gigs") with clear scope and pricing tiers.',
    whatCanBeSold: 'Logo, poster, thumbnail, social media design, writing, scripts, video editing, web design, spreadsheets, SEO, dashboards, and automation setup.',
    minAgeSummary: 'Under 13 prohibited. Ages 13–17 permitted ONLY via an account owned and managed by a parent or legal guardian.',
    requiresGuardianUnder18: true,
    under13Allowed: false,
    feesSummary: 'Flat 20% seller service fee on completed orders (including tips and custom offers). Additional withdrawal or currency-conversion fees may apply depending on payout method.',
    portfolioSetup: 'Add 3–5 genuine self-initiated sample projects per Gig gallery with sharp cover thumbnails showing the exact deliverable buyers receive.',
    presentationTips: 'Use a specific Gig title ("I will design 3 event posters in Canva"), define Basic/Standard/Premium tiers clearly, and state turnaround and revision counts upfront.',
    pros: [
      'Buyers actively search for specific deliverables so beginners do not need a large audience first.',
      'Structured order flow helps clarify requirements, revisions, and deadlines.',
      'Works well for repeatable creative, writing, video, and technical micro-services.',
    ],
    cons: [
      'Flat 20% service fee reduces net payout per order.',
      'High competition on broad keywords—requires sharp niche positioning.',
      'Strict platform communication rules; never share external contact details to bypass orders.',
    ],
    officialPolicyUrl: 'https://www.fiverr.com/terms_of_service',
    safetyReminder: 'Never lie about your age or create a duplicate account. Under-18 learners must have a parent/legal guardian own the account and complete ID verification. Never accept off-platform payment requests.',
  },

  etsy: {
    id: 'etsy',
    name: 'Etsy',
    kind: 'digital-marketplace',
    verificationStatus: 'official-policy-verified',
    lastVerifiedLabel: 'Official Seller & Minors Policy verified',
    whatItIs: 'Global marketplace focused on handmade goods, craft supplies, vintage items, and original digital downloads/templates.',
    whatCanBeSold: 'Editable Canva templates, printable planners, bookmarks, handmade gifts, stationery, personalised notebooks, digital illustrations, and wedding/event printables.',
    minAgeSummary: 'Under 13 prohibited. Ages 13–17 require direct supervision and permission, with a parent or legal guardian as the official shop/account owner.',
    requiresGuardianUnder18: true,
    under13Allowed: false,
    feesSummary: '$0.20 USD listing fee per item (auto-renews every 4 months or when sold) plus 6.5% transaction fee on total price (including shipping and gift wrap). Payment processing/regional fees may also apply.',
    portfolioSetup: 'Design clean mockup slides demonstrating editable pages, file formats delivered, usage instructions, and dimensions rather than showing only a raw file.',
    presentationTips: 'Write clear search keywords in the title and tags, explicitly state "Digital download — no physical item shipped" where applicable, and show honest product photos for handmade goods.',
    pros: [
      'High buyer intent for templates, planners, digital art, and handmade personalised gifts.',
      'Digital products can be created once and sold repeatedly with zero shipping.',
      'Transparent, published per-listing fee structure.',
    ],
    cons: [
      'Listing fees accrue even before sales, and advertising/processing costs reduce margin.',
      'Seller eligibility, payment availability, and local tax rules vary by country.',
      'Original design work only—trademarked characters or copied templates risk suspension.',
    ],
    officialPolicyUrl: 'https://www.etsy.com/legal/minors/',
    safetyReminder: 'Parent/legal guardian must hold identity, bank, and tax details for ages 13–17 and be listed in the shop "About" section. Never resell copyrighted logos or stolen art.',
  },

  upwork: {
    id: 'upwork',
    name: 'Upwork',
    kind: 'marketplace',
    verificationStatus: 'official-policy-verified',
    lastVerifiedLabel: 'Official Terms & Fee Policy verified',
    whatItIs: 'Professional freelance platform where businesses post project briefs and freelancers submit tailored proposals.',
    whatCanBeSold: 'Website development, UI/UX design, copywriting, technical writing, SEO, analytics, dashboards, AI automation, accounting basics, and ongoing business retainers.',
    minAgeSummary: 'Strictly 18+ only. Under-18 accounts are prohibited and permanently suspended if discovered.',
    requiresGuardianUnder18: true,
    under13Allowed: false,
    feesSummary: 'Variable 0%–15% freelancer service fee locked per contract and shown before you submit a proposal. Connects are typically required to apply to jobs.',
    portfolioSetup: 'Highlight 3–4 outcome-oriented case studies showing the problem, your process, tools used, and final deliverable (label self-initiated work honestly).',
    presentationTips: 'Keep proposals concise: address the client’s exact problem in line 1, link one relevant sample, outline your steps, and ask one thoughtful clarifying question.',
    pros: [
      'Strong for longer-term B2B, software, writing, and retainer contracts.',
      'Structured milestones and escrow protection reduce non-payment risk.',
      'Clear fee visibility before accepting or proposing on a contract.',
    ],
    cons: [
      'Not accessible to learners under 18—wait until eligible.',
      'Submitting proposals may require paid Connects.',
      'Competing against experienced professionals requires strong proof of work.',
    ],
    officialPolicyUrl: 'https://support.upwork.com/',
    safetyReminder: 'Strictly 18+ — NEVER misrepresent your age. Watch for scam job posts asking you to move to Telegram/WhatsApp immediately or pay a "security deposit" before starting work.',
  },

  gumroad: {
    id: 'gumroad',
    name: 'Gumroad',
    kind: 'digital-marketplace',
    verificationStatus: 'official-policy-verified',
    lastVerifiedLabel: 'Official Terms & Pricing verified',
    whatItIs: 'Creator-friendly storefront for selling digital downloads, templates, e-books, study guides, icon packs, and small software tools directly to your audience.',
    whatCanBeSold: 'Canva template packs, Notion/spreadsheet systems, e-books, mini-courses, UI kits, code starters, prompt guides, research briefs, and newsletters.',
    minAgeSummary: '13+ to create an account. Ages 13–17 require a legal guardian linked for payouts.',
    requiresGuardianUnder18: true,
    under13Allowed: false,
    feesSummary: '10% + $0.50 per direct sale (plus standard payment processing fees such as Stripe 2.9% + $0.30 where applicable), or 30% flat fee on sales generated via Gumroad Discover. No monthly fee.',
    portfolioSetup: 'Create a focused product page with a crisp preview image, table of contents/screenshots, "Who this is for", "What is included", and a free sample preview if helpful.',
    presentationTips: 'Start with a small, crystal-clear resource that solves one specific problem rather than a huge unfocused bundle.',
    pros: [
      'No monthly subscription fee—great for testing your first digital product.',
      'Supports direct link sharing, pay-what-you-want, and simple license delivery.',
      'Handles basic file delivery and digital receipts automatically.',
    ],
    cons: [
      'Direct sales require bringing your own audience (social media, blog, community).',
      'Discover fee (30%) is substantially higher than direct sales.',
      'Standard processing fees apply on top of the direct platform fee.',
    ],
    officialPolicyUrl: 'https://gumroad.com/pricing',
    safetyReminder: 'Under-18 creators must link a legal guardian for payout setup and tax compliance. Only sell original work or assets you are properly licensed to redistribute.',
  },

  kdp: {
    id: 'kdp',
    name: 'Amazon KDP',
    kind: 'publishing',
    verificationStatus: 'official-policy-verified',
    lastVerifiedLabel: 'Official KDP Royalty & Age Policy verified',
    whatItIs: 'Amazon’s self-publishing platform for eBooks, paperbacks, and hardcovers printed on demand.',
    whatCanBeSold: 'Original e-books, practical guides, educational workbooks, notebooks/journals (low-content books), storybooks, and illustrated children’s titles.',
    minAgeSummary: 'Strictly 18+ (or age of majority) to hold an account. A parent or legal guardian may open the account and act as the publisher for a minor’s book.',
    requiresGuardianUnder18: true,
    under13Allowed: false,
    feesSummary: 'No upfront upload fee. eBooks: 70% royalty option (within eligible price bands such as $2.99–$12.99 and territories, minus delivery costs) or 35% option. Print: 60% × List Price minus printing costs.',
    portfolioSetup: 'Verify clean interior formatting, readable typography, original cover art, accurate metadata, and proofread every page before publishing.',
    presentationTips: 'Check niche competition honestly, pick accurate categories, and invest time in a legible thumbnail-sized cover and honest blurb.',
    pros: [
      'Zero upfront inventory cost thanks to print-on-demand.',
      'Global storefront reach for original educational guides and fiction.',
      'Clear published royalty formulas.',
    ],
    cons: [
      'Account holder must be 18+ (guardian required as publisher for minors).',
      'Strict rules against copyright infringement, spammy AI dumps, or misleading metadata.',
      'Marketing still drives visibility—publishing alone does not guarantee sales.',
    ],
    officialPolicyUrl: 'https://kdp.amazon.com/en_US/help/topic/G200644210',
    safetyReminder: 'Never copy content from other books or claim false credentials. Disclose AI-generated content accurately as required by KDP submission rules.',
  },

  'local-businesses': {
    id: 'local-businesses',
    name: 'Local Businesses (Shops, Cafes, Coaching Centres)',
    kind: 'local',
    verificationStatus: 'channel-guidance',
    lastVerifiedLabel: 'Practical local channel guidance',
    whatItIs: 'Neighbourhood shops, restaurants, salons, coaching centres, clinics, gyms, and event organisers that need reliable visual, digital, or print help.',
    whatCanBeSold: 'Festival/offer posters, menus, Instagram posts, simple websites, Google Business profile setup, product photography, WhatsApp catalogue graphics, packaging, custom gifts, and bookkeeping sheets.',
    minAgeSummary: 'Open to learners with parent/guardian awareness and permission. Always involve a trusted adult when visiting unfamiliar venues or handling money.',
    requiresGuardianUnder18: true,
    under13Allowed: false,
    feesSummary: 'No platform commission. Direct arrangement agreed upfront with the business owner (note any applicable local taxes or printing costs).',
    portfolioSetup: 'Show 2–3 mock samples tailored specifically to local businesses (e.g., a redesign concept of a sample cafe menu or coaching centre admission poster).',
    presentationTips: 'Focus on clear outcomes ("helps announce your weekend offer clearly") rather than technical jargon. Keep conversations brief and polite during non-rush hours.',
    pros: [
      'Zero marketplace fees and far less global competition.',
      'Easier to build trust face-to-face or through family/community introductions.',
      'Leads naturally to repeat monthly work and local word-of-mouth referrals.',
    ],
    cons: [
      'Requires confidence to start respectful conversations and follow up.',
      'Local budgets may be smaller than international B2B contracts.',
      'Scope creep happens easily if deliverables and revisions are not written down first.',
    ],
    safetyReminder: 'Never share your personal home address or private phone number publicly. For in-person meetings under 18, always have a parent/guardian accompany you or handle payment collection.',
  },

  'direct-outreach': {
    id: 'direct-outreach',
    name: 'Direct Business Outreach (Email / DM)',
    kind: 'direct-outreach',
    verificationStatus: 'channel-guidance',
    lastVerifiedLabel: 'Ethical outreach guidance',
    whatItIs: 'Sending short, individually researched, permission-respecting messages to specific businesses or founders who visibly need your skill.',
    whatCanBeSold: 'Website redesigns, SEO audits, content writing, email sequences, dashboards, workflow automation, branding refreshes, and product descriptions.',
    minAgeSummary: 'Best for older teens (with parent/guardian email or oversight) and adults. Follow local privacy and anti-spam rules.',
    requiresGuardianUnder18: true,
    under13Allowed: false,
    feesSummary: 'No platform commission; keep optional tools free at the start. Only send messages using a dedicated project email, never spam lists.',
    portfolioSetup: 'Prepare a single clean portfolio link or 1-page PDF showing 2–3 relevant examples plus one brief observation specific to that business.',
    presentationTips: 'Keep it under 100 words: 1 specific observation, 1 clear way you can help, 1 relevant sample, and 1 low-pressure question. No mass copy-paste blasting.',
    pros: [
      'You choose exact businesses you genuinely want to help.',
      'No commission fees or bidding wars.',
      'Builds real-world communication, research, and sales skills.',
    ],
    cons: [
      'Reply rates are naturally low—rejection is normal and not personal.',
      'Takes careful research per prospect so messages never feel like spam.',
      'Requires documenting terms clearly before starting work.',
    ],
    safetyReminder: 'Use a dedicated work/project email instead of personal details. Never click suspicious links or pay fees to "unlock" a client project. Stop contacting anyone who asks you to stop.',
  },

  'creator-communities': {
    id: 'creator-communities',
    name: 'Creator Communities & YouTube / Short-Form Creators',
    kind: 'creator-community',
    verificationStatus: 'channel-guidance',
    lastVerifiedLabel: 'Creator ecosystem guidance',
    whatItIs: 'Independent YouTubers, podcasters, educators, streamers, and Instagram/Reels creators who publish frequently and need consistent production support.',
    whatCanBeSold: 'YouTube thumbnails, video editing, Reels/Shorts cuts, script writing, channel branding, motion graphics, newsletter writing, and content repurposing.',
    minAgeSummary: 'Creators are typically reachable via public business emails. Minors should involve a parent/guardian before agreeing to terms or payment.',
    requiresGuardianUnder18: true,
    under13Allowed: false,
    feesSummary: 'No platform fee on direct deals. Watch for platform scams and verify official business emails listed on the creator’s channel "About" page.',
    portfolioSetup: 'Build 2–3 sample edits, thumbnails, or rewritten hooks clearly labeled as "Spec Sample / Practice Piece" (never claim a creator hired you if they did not).',
    presentationTips: 'Approach growing mid-sized creators (5k–100k followers) who upload regularly—mega creators already have full teams.',
    pros: [
      'Recurring weekly/monthly work when you match a creator’s style.',
      'Easy to research their exact tone and visual style before reaching out.',
      'Fast feedback loops help improve quality rapidly.',
    ],
    cons: [
      'Creator budgets vary widely—some offer exposure instead of fair scope agreements.',
      'Turnaround expectations around upload schedules can be tight.',
      'Always agree on revision limits before editing.',
    ],
    safetyReminder: 'Verify the creator’s real business email (watch for impersonator accounts). Never work on large unpaid "test projects"—a tiny watermarked sample or existing portfolio piece is enough.',
  },

  'education-orgs': {
    id: 'education-orgs',
    name: 'Schools, Colleges & Educational Organisations',
    kind: 'education',
    verificationStatus: 'channel-guidance',
    lastVerifiedLabel: 'Campus & education guidance',
    whatItIs: 'Schools, student clubs, libraries, coaching institutes, tutors, and community learning groups needing visual, writing, or simple digital support.',
    whatCanBeSold: 'Presentation decks, study guides, educational content, event posters, school-friendly stationery/notebooks, bookmarks, event videos, and club websites.',
    minAgeSummary: 'Very suitable for students following school rules and parent/teacher approval. Never disrupt classes or sell restricted items.',
    requiresGuardianUnder18: true,
    under13Allowed: false,
    feesSummary: 'No marketplace fee. Always confirm school permission before running any campus sales or custom orders.',
    portfolioSetup: 'Create clean academic presentation samples, event flyer examples, or neat product photographs showing durability and neat finishing.',
    presentationTips: 'Ask faculty advisors or club leads if they need help for an upcoming festival, seminar, or awareness week.',
    pros: [
      'Safe, familiar first environment with real feedback.',
      'Ideal for school-friendly micro-businesses and beginner portfolios.',
      'Builds leadership, reliability, and teamwork proof.',
    ],
    cons: [
      'Seasonal demand tied to exam and event calendars.',
      'Keep pricing fair and affordable for student/club budgets.',
      'Always balance orders with studies.',
    ],
    safetyReminder: 'Follow your school’s policies on student enterprises and keep parents/teachers informed about orders and payments.',
  },

  'linkedin-networking': {
    id: 'linkedin-networking',
    name: 'LinkedIn & Professional Networking',
    kind: 'networking',
    verificationStatus: 'channel-guidance',
    lastVerifiedLabel: 'Professional networking guidance',
    whatItIs: 'Professional network for connecting with startup founders, managers, agencies, and HR teams looking for skills, internships, or project contractors.',
    whatCanBeSold: 'B2B writing, SEO, web development, UI/UX, dashboards, automation, brand strategy, marketing analytics, internships, and entry-level roles.',
    minAgeSummary: 'Minimum account age is 16+ per LinkedIn terms. Younger learners should build a static portfolio showcase with guardian guidance instead.',
    requiresGuardianUnder18: false,
    under13Allowed: false,
    feesSummary: 'Free core profile and posting. No commission on direct project or internship inquiries.',
    portfolioSetup: 'Publish concise breakdown posts of real learning projects ("How I redesigned a bakery website layout for mobile clarity") instead of generic motivational quotes.',
    presentationTips: 'Set a clear headline ("Learning UI/UX & No-Code Web Design | Sharing Practice Case Studies"), add featured portfolio links, and engage genuinely with people in your niche.',
    pros: [
      'High trust for B2B services, internships, and mentorship.',
      'Zero commission fees.',
      'Long-term compounding reputation from documenting honest work.',
    ],
    cons: [
      'Takes consistency before inbound inquiries arrive.',
      'Not ideal for low-ticket physical crafts or impulse templates.',
      'Watch out for fake recruiter/task scams.',
    ],
    safetyReminder: 'Never share sensitive ID numbers, OTPs, or home addresses on your profile or in recruiter DMs. Genuine employers never ask you to pay for equipment upfront.',
  },

  'portfolio-showcase': {
    id: 'portfolio-showcase',
    name: 'Behance / Dribbble / GitHub Showcase',
    kind: 'portfolio-showcase',
    verificationStatus: 'channel-guidance',
    lastVerifiedLabel: 'Portfolio discovery guidance',
    whatItIs: 'Public proof-of-work galleries where designers, developers, and creators display finished case studies and receive discovery traffic.',
    whatCanBeSold: 'Used to attract logo, brand identity, illustration, UI/UX, motion graphics, web design, software, and open-source tool inquiries.',
    minAgeSummary: 'Check each site’s minimum age (commonly 13+ with parental permission for minors). Use a display handle instead of exposing private details.',
    requiresGuardianUnder18: true,
    under13Allowed: false,
    feesSummary: 'Free core showcase accounts on Behance and GitHub. Used primarily to earn trust and convert leads rather than process payments directly.',
    portfolioSetup: 'Upload structured case studies (Brief → Process → Final Result → Tools Used) or clean GitHub READMEs with screenshots and setup instructions.',
    presentationTips: 'Link your showcase everywhere you pitch—even one strong documented project outperforms ten unexplained screenshots.',
    pros: [
      'Builds immediate credibility before asking for an order.',
      'Helps you visually track how fast your craft is improving.',
      'Easy to link inside proposals, emails, and applications.',
    ],
    cons: [
      'Not a checkout platform—pair with direct contracts or verified marketplaces.',
      'Can feel intimidating comparing beginner pieces to senior studios.',
    ],
    safetyReminder: 'Remove private API keys, real client confidential files, or personal phone numbers before publishing screenshots or repositories.',
  },

  'referrals-events': {
    id: 'referrals-events',
    name: 'Referrals, Family Network & Local Craft Fairs',
    kind: 'local',
    verificationStatus: 'channel-guidance',
    lastVerifiedLabel: 'Community channel guidance',
    whatItIs: 'Word-of-mouth recommendations from satisfied early customers, relatives, neighbours, community fairs, and weekend pop-up stalls.',
    whatCanBeSold: 'Handmade goods, bookmarks, custom gifts, personalised notebooks, stationery bundles, event posters, photography, and neighbourhood services.',
    minAgeSummary: 'Best starter channel for students and minors when supervised by a parent, guardian, or teacher.',
    requiresGuardianUnder18: true,
    under13Allowed: false,
    feesSummary: 'No online commission; community stalls may charge a small table/space fee that must be factored into pricing.',
    portfolioSetup: 'Bring clean physical samples, neatly printed price tags, and a simple order notebook (no messy scraps).',
    presentationTips: 'After delivering great work, politely ask: "If you know one friend or shop who might need this, feel free to share my sample link."',
    pros: [
      'Highest natural trust—people buy easily from someone recommended.',
      'Immediate real-world customer feedback on quality and pricing.',
      'No digital algorithms or ad spend required.',
    ],
    cons: [
      'Smaller initial audience size compared to online marketplaces.',
      'Requires reliable delivery because reputation spreads locally.',
    ],
    safetyReminder: 'Handle local fairs and cash collections with a parent/guardian present. Always confirm stall rules and costs in writing before booking.',
  },

  'ecommerce-marketplaces': {
    id: 'ecommerce-marketplaces',
    name: 'E-commerce Marketplaces & Own Storefront',
    kind: 'ecommerce',
    verificationStatus: 'channel-guidance',
    lastVerifiedLabel: 'Commerce policy reminder',
    whatItIs: 'Selling physical or print-on-demand goods via registered online marketplaces (e.g., Amazon Seller, Flipkart, Meesho) or your own storefront (e.g., Shopify).',
    whatCanBeSold: 'Handmade crafts, stationery, curated retail items, print-on-demand apparel/mugs, custom gift boxes, and wholesale-sourced goods.',
    minAgeSummary: 'Major commercial marketplaces and payment gateways typically require business owners to be 18+ with valid bank, identity, and tax registration (parent/guardian must legally register any minor-led venture).',
    requiresGuardianUnder18: true,
    under13Allowed: false,
    feesSummary: 'Platform-specific commissions, shipping, packaging, returns, taxes, and payment gateway fees vary by category and country—always verify current fee schedules directly on the platform’s official seller page before listing.',
    portfolioSetup: 'Shoot crisp daylight product photos from multiple angles, list exact dimensions/materials, and write honest delivery timelines and return terms.',
    presentationTips: 'Start with a very small batch (5–10 units) to test real customer demand and return rates before holding expensive inventory.',
    pros: [
      'Scales beyond local walking distance.',
      'Structured shipping labels and buyer trust infrastructure.',
    ],
    cons: [
      'Registration, tax compliance, returns, and shipping fees require adult oversight.',
      'Thin margins if product cost, packaging, and ads are not carefully calculated.',
    ],
    safetyReminder: 'Never buy bulk inventory with borrowed money or promise "guaranteed sales." Verify exact category commissions, return penalties, and legal requirements directly on each official seller portal.',
  },
};

export function getVerifiedPlatformsForIds(ids: ReadonlyArray<string>): VerifiedPlatform[] {
  const out: VerifiedPlatform[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) continue;
    const found = VERIFIED_PLATFORMS[id];
    if (found) {
      seen.add(id);
      out.push(found);
    }
  }
  return out;
}
