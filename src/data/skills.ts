import type { Mission, Skill, SkillId } from '../types/pratibha.ts';

export const SKILLS: Record<SkillId, Skill> = {
  'canva-poster-design': {
    id: 'canva-poster-design',
    title: 'Canva Poster Design',
    shortTitle: 'Poster Design',
    description:
      'Learn visual hierarchy, typography, colour harmony, and real-world promotional layout design using Canva on phone or laptop.',
    difficulty: 'Beginner Friendly',
    idealFor: 'Visual thinkers who enjoy posters, social graphics, colours, and clean layout.',
    toolsNeeded: 'Free Canva account (phone app or browser)',
  },
  'content-writing': {
    id: 'content-writing',
    title: 'Content Writing',
    shortTitle: 'Content Writing',
    description:
      'Master clear explanations, persuasive hooks, product descriptions, captions, and structured articles that local businesses and creators actually pay for.',
    difficulty: 'Beginner Friendly',
    idealFor: 'Clear communicators who enjoy reading, explaining ideas, and writing on phone or laptop.',
    toolsNeeded: 'Any text editor or built-in PRATIBHA workspace',
  },
};

export const SKILL_LIST: Skill[] = [SKILLS['canva-poster-design'], SKILLS['content-writing']];

function spiralPosition(index: number, total: number): [number, number, number] {
  const t = index / (total - 1);
  const angle = t * Math.PI * 2.6 - Math.PI * 0.6;
  const radius = 2.4 + t * 2.6;
  const x = Number((Math.cos(angle) * radius).toFixed(2));
  const y = Number(((t - 0.5) * 4.2 + Math.sin(t * Math.PI * 3) * 0.35).toFixed(2));
  const z = Number((Math.sin(angle) * radius * 0.72).toFixed(2));
  return [x, y, z];
}

export const CANVA_MISSIONS: Mission[] = [
  {
    id: 'cpd-day-1',
    skillId: 'canva-poster-design',
    day: 1,
    title: 'Understand Poster Design Fundamentals',
    objective: 'Identify what makes a promotional poster readable in 3 seconds versus cluttered.',
    estimatedMinutes: 35,
    instructions: [
      'Open Canva (mobile or web) and create a blank A4 or Instagram Portrait (1080×1350) canvas.',
      'Pick a simple community event (such as a neighbourhood book swap or college coding meetup).',
      'Create a clean 3-block poster containing only: 1 bold event title, 1 date/time/location block, and 1 clear action line ("Register free at the library desk").',
      'Leave at least 25% of the canvas as open breathing space with zero extra stickers.',
      'Export as PNG or JPG and upload it here.',
    ],
    deliverable: 'A minimalist 3-block event poster image (PNG/JPG) showing clear spacing.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Exactly one clear main title that stands out immediately',
      'Readable date, time, and location block',
      'One explicit call-to-action line',
      'Clean margins and generous empty breathing space without clutter',
    ],
    guidanceExample:
      'Example: Top third holds "Saturday Book Exchange" in bold dark navy on a warm cream background. Middle holds "14 Dec · 4:00 PM · Civic Library". Bottom holds "Bring 2 books, take 2 home".',
    completionRequirements: 'AI Proof Checker verdict must be Ready with clear hierarchy and clean margins.',
    constellationPosition: spiralPosition(0, 14),
  },
  {
    id: 'cpd-day-2',
    skillId: 'canva-poster-design',
    day: 2,
    title: 'Master Visual Hierarchy with Size & Contrast',
    objective: 'Guide the viewer eye from Primary Headline → Key Detail → Action using deliberate size ratios.',
    estimatedMinutes: 40,
    instructions: [
      'Create a poster for a local weekend workshop (e.g., "Origami for Beginners" or "Spoken English Club").',
      'Use a strict size scale: Headline at least 2.5× larger than subheadings, and body text clearly smaller.',
      'Use contrast (dark text on light surface or light text on deep background) so every line reads easily at phone-screen thumbnail size.',
      'Align all text consistently (all left-aligned or all centered—do not mix randomly).',
    ],
    deliverable: 'Workshop poster PNG/JPG demonstrating 3-level visual hierarchy.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Distinct 3-level size contrast (Headline > Subheading > Details)',
      'High text-to-background contrast across all text blocks',
      'Consistent alignment throughout the layout',
    ],
    guidanceExample:
      'Keep your title around 64pt, date/venue around 24pt, and registration note around 16pt. Avoid putting bright yellow text on white.',
    completionRequirements: 'AI Proof Checker verifies unmistakable reading order and strong contrast.',
    constellationPosition: spiralPosition(1, 14),
  },
  {
    id: 'cpd-day-3',
    skillId: 'canva-poster-design',
    day: 3,
    title: 'Create a Basic Promotional Poster',
    objective: 'Design a clean, practical promotional flyer for a neighbourhood service (tuition, tailoring, or bike repair).',
    estimatedMinutes: 45,
    instructions: [
      'Choose a realistic local business in your town or neighbourhood (for example, "Asha Home Tiffin Service" or "Ravi Cycle Repair").',
      'Include: Business name, 2–3 core offerings as short scannable lines, operating hours, and a clear placeholder contact line (use a sample number like +91 98XXX XXXXX, never your real personal number).',
      'Add one relevant simple illustration or photo framed neatly without covering the text.',
    ],
    deliverable: 'Local service promotional poster (PNG/JPG) using safe placeholder contact info.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Clear business name and value proposition',
      '2–3 concise service highlights without walls of text',
      'Clean visual framing where graphics never obscure words',
      'Uses placeholder contact info rather than real personal details',
    ],
    guidanceExample:
      'Use a two-zone layout: top photo/illustration banner with title, bottom solid surface card with 3 bullet offerings and hours.',
    completionRequirements: 'AI Proof Checker confirms readable service offer and balanced framing.',
    constellationPosition: spiralPosition(2, 14),
  },
  {
    id: 'cpd-day-4',
    skillId: 'canva-poster-design',
    day: 4,
    title: 'Typography Pairing & Spacing Discipline',
    objective: 'Pair two complementary fonts cleanly and fix awkward line spacing and letter crowding.',
    estimatedMinutes: 40,
    instructions: [
      'Create a motivational-free educational event poster: "How to Manage Study Time Before Board Exams" or "Intro to Digital Spreadsheets".',
      'Select maximum 2 font families: one strong display font for the title and one clean sans-serif for details.',
      'Adjust line height (1.2 for headlines, 1.45 for body) and avoid ALL-CAPS paragraphs.',
      'Ensure no word is awkwardly hyphenated or touching the edge of a shape.',
    ],
    deliverable: 'Typography-focused poster image showcasing a disciplined 2-font pairing.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Uses at most 2 distinct font families harmoniously',
      'Comfortable line spacing and inner padding inside boxes',
      'Zero overlapping letters or cramped edges',
    ],
    guidanceExample:
      'Try pairing a bold geometric heading font like Montserrat or Outfit with a clean readable body font like Plus Jakarta Sans or Lato.',
    completionRequirements: 'AI Proof Checker confirms clean font pairing and balanced text padding.',
    constellationPosition: spiralPosition(3, 14),
  },
  {
    id: 'cpd-day-5',
    skillId: 'canva-poster-design',
    day: 5,
    title: 'Colour Combinations & Mood Control',
    objective: 'Apply the 60-30-10 colour rule so a poster looks intentional rather than chaotic.',
    estimatedMinutes: 40,
    instructions: [
      'Pick a theme: a calm yoga/wellness session OR an energetic sports tournament.',
      'Limit your palette to 3 colours: 60% neutral background, 30% supporting dark/muted tone, 10% single accent colour for the headline highlight or CTA button.',
      'Make sure your accent colour complements the mood (e.g., sage/cream for wellness, navy/amber for sports).',
    ],
    deliverable: 'Poster PNG/JPG built strictly with a 60-30-10 3-colour palette.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Cohesive 3-colour palette following 60-30-10 balance',
      'Accent colour reserved for key focal text or CTA',
      'Colour mood fits the subject naturally',
    ],
    guidanceExample:
      'Avoid using 5–6 rainbow colours. A deep forest green background (60%), warm beige panel (30%), and terracotta accent button (10%) looks studio-made.',
    completionRequirements: 'AI Proof Checker validates cohesive colour harmony and restrained accent use.',
    constellationPosition: spiralPosition(4, 14),
  },
  {
    id: 'cpd-day-6',
    skillId: 'canva-poster-design',
    day: 6,
    title: 'Design a Cultural or Festival Sale Poster',
    objective: 'Balance festive warmth with sharp commercial readability for an Indian retail occasion.',
    estimatedMinutes: 45,
    instructions: [
      'Design a festive greeting + offer poster for a small bakery, handicraft stall, or bookstore (e.g., Diwali Gift Hampers, Pongal Sweet Box, or Monsoon Book Fair).',
      'Keep festive motifs (diyas, marigold patterns, geometric borders) subtle in corners or frames so they enhance—never compete with—the offer text.',
      'State the exact offer clearly (e.g., "Handmade Sweet Boxes starting at ₹299 · Pre-order by Friday").',
    ],
    deliverable: 'Festive retail poster image balancing cultural motifs with crisp offer clarity.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Festive visual elements framed cleanly without blocking text',
      'Clear product name, offer/price context, and ordering instruction',
      'Legible typography with strong contrast over decorative background',
    ],
    guidanceExample:
      'Place decorative corner motifs softly at 20–30% opacity or around a solid central card where your typography sits cleanly.',
    completionRequirements: 'AI Proof Checker verifies festive aesthetic without sacrificing legibility.',
    constellationPosition: spiralPosition(5, 14),
  },
  {
    id: 'cpd-day-7',
    skillId: 'canva-poster-design',
    day: 7,
    title: 'Critique & Redesign an Existing Poster',
    objective: 'Transform a cluttered flyer layout into a crisp, trustworthy modern poster.',
    estimatedMinutes: 50,
    instructions: [
      'Take your Day 3 promotional poster (or create a fresh local coaching/music class flyer).',
      'Remove at least 30% of unnecessary decorative icons, borders, or filler words.',
      'Upgrade the spacing using an invisible grid: align left edges cleanly, group related info (time + venue together), and give the main headline room to breathe.',
    ],
    deliverable: 'Redesigned, decluttered poster image with tighter grid alignment.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Tight visual alignment along consistent horizontal and vertical grid lines',
      'Related details grouped cleanly with clear separation between sections',
      'Zero redundant decorative clutter',
    ],
    guidanceExample:
      'Turn on Canva rulers/guides (Shift+R) and snap every text box and image edge to a clean 40px outer margin.',
    completionRequirements: 'AI Proof Checker confirms disciplined grid alignment and refined spacing.',
    constellationPosition: spiralPosition(6, 14),
  },
  {
    id: 'cpd-day-8',
    skillId: 'canva-poster-design',
    day: 8,
    title: 'Create a Food & Beverage Advertisement',
    objective: 'Make a food item look appetizing while keeping price, ingredients, and ordering info crystal clear.',
    estimatedMinutes: 45,
    instructions: [
      'Pick one hero food item (e.g., Masala Chai & Bun Maska combo, Homemade Mango Lassi, or Millet Brownie Box).',
      'Place a crisp, appetizing photo as the focal visual (takes up 45–55% of the frame).',
      'Add a clean price callout (e.g., "₹149 Combo"), 3-word sensory description ("Freshly brewed · Warm & crispy"), and stall/delivery timing.',
    ],
    deliverable: 'Food advertisement poster image featuring a strong hero food visual and price callout.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Appetizing focal food visual occupying prominent canvas share',
      'Clear item name, price callout, and brief sensory detail',
      'Readable text placed over clean surface or gradient scrim',
    ],
    guidanceExample:
      'If placing white text over a food photo, add a subtle dark gradient behind the text area so nothing disappears into highlights.',
    completionRequirements: 'AI Proof Checker confirms strong visual appetite appeal and clear offer text.',
    constellationPosition: spiralPosition(7, 14),
  },
  {
    id: 'cpd-day-9',
    skillId: 'canva-poster-design',
    day: 9,
    title: 'Design a Pet-Care Promotional Poster',
    objective: 'Build trust and warmth for a care-oriented service (pet grooming, dog walking, or vet clinic camp).',
    estimatedMinutes: 45,
    instructions: [
      'Create a square (1080×1080) social ad for a neighbourhood pet-care service ("Paws & Care Weekend Grooming" or "Safe Evening Dog Walks").',
      'Use warm, approachable colours and a clear friendly pet photo or clean vector illustration.',
      'Highlight safety/trust details (e.g., "Gentle organic shampoo · Trained handlers · Weekend slots").',
    ],
    deliverable: 'Square 1:1 pet-care promotional poster image.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Warm, trustworthy tone suited to a care service',
      'Clear service scope and trust reassurance points',
      'Balanced 1:1 square composition without crowded edges',
    ],
    guidanceExample:
      'Use soft warm slate or cream backgrounds with an amber or teal accent badge for the booking call-to-action.',
    completionRequirements: 'AI Proof Checker validates square framing, trust cues, and clean layout.',
    constellationPosition: spiralPosition(8, 14),
  },
  {
    id: 'cpd-day-10',
    skillId: 'canva-poster-design',
    day: 10,
    title: 'Design a Social Media Carousel Cover',
    objective: 'Hook scrollers on Slide 1 with an unmistakable curiosity-driven headline and swipe cue.',
    estimatedMinutes: 40,
    instructions: [
      'Design Slide 1 (1080×1350) of an educational Instagram/LinkedIn carousel—for example: "5 Free Tools Every Student Should Bookmark" or "3 Mistakes Small Shops Make on WhatsApp".',
      'Make the headline big enough to read on a small phone feed without squinting.',
      'Include a clean "Swipe →" visual indicator and subtle author/brand handle placeholder.',
    ],
    deliverable: 'Carousel cover slide image optimized for mobile feed legibility.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Thumb-stopping, large-scale headline readable at small mobile size',
      'Clear "Swipe" or continuation cue',
      'Minimalist layout with under 15 words total on the cover',
    ],
    guidanceExample:
      'Great carousel covers keep text under 12 words and use bold highlight colour on the key number or promise.',
    completionRequirements: 'AI Proof Checker verifies mobile-scale readability and concise cover hook.',
    constellationPosition: spiralPosition(9, 14),
  },
  {
    id: 'cpd-day-11',
    skillId: 'canva-poster-design',
    day: 11,
    title: 'Execute a Client Brief Independently',
    objective: 'Translate a realistic written client requirement into an accurate poster without templates.',
    estimatedMinutes: 50,
    instructions: [
      'Client Brief: "GreenLeaf Indoor Plants" wants an A4/Portrait poster for a Sunday Plant Care Workshop. Must include: Date (Sunday 10 AM), Fee (₹199 includes 1 sapling), Location (Indiranagar Community Hall), and clean botanical green + off-white palette.',
      'Start from a blank canvas (no pre-made Canva template) and deliver all four brief requirements accurately.',
    ],
    deliverable: 'Custom poster image fulfilling every requirement in the GreenLeaf brief.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Accurately includes brand name "GreenLeaf Indoor Plants"',
      'Includes Sunday 10 AM timing, ₹199 + 1 sapling fee, and Indiranagar Community Hall',
      'Uses botanical green and clean off-white colour direction',
      'Original balanced composition without clutter',
    ],
    guidanceExample:
      'Double-check spelling of every client-supplied detail before exporting—missing a fee or venue is the #1 beginner mistake.',
    completionRequirements: 'AI Proof Checker verifies 100% adherence to the GreenLeaf client brief.',
    constellationPosition: spiralPosition(10, 14),
  },
  {
    id: 'cpd-day-12',
    skillId: 'canva-poster-design',
    day: 12,
    title: 'Build a Complete Campaign Hero Poster',
    objective: 'Combine brand identity, offer clarity, visual storytelling, and CTA into one cohesive campaign piece.',
    estimatedMinutes: 55,
    instructions: [
      'Invent a realistic student-led or neighbourhood brand (e.g., "CraftKatha Handmade Notebooks" or "ByteStart Coding Camp").',
      'Design a flagship launch poster featuring: Brand mark/name, Launch headline, 2–3 concrete benefits, launch price/date, and a prominent CTA.',
      'Ensure typography, colour palette, and imagery work together as a unified brand.',
    ],
    deliverable: 'Flagship campaign launch poster image ready for client presentation.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Unified brand feel across fonts, colours, and visuals',
      'Compelling launch headline and clear product/event value',
      'Prominent CTA and balanced hierarchy',
    ],
    guidanceExample:
      'Imagine presenting this poster to a shop owner or college club president—would they approve printing or posting it today?',
    completionRequirements: 'AI Proof Checker confirms cohesive brand execution and strong visual craft.',
    constellationPosition: spiralPosition(11, 14),
  },
  {
    id: 'cpd-day-13',
    skillId: 'canva-poster-design',
    day: 13,
    title: 'Iterate & Elevate Using AI Critique',
    objective: 'Practice professional design iteration by polishing a poster after critical feedback.',
    estimatedMinutes: 45,
    instructions: [
      'Take your Day 12 campaign poster (or an earlier poster that had tight spacing) and inspect every pixel.',
      'Fix micro-details: equalize padding on all sides of cards, refine font weights, strengthen contrast on small labels, and remove any stray alignment drift.',
      'Submit the polished v2 design.',
    ],
    deliverable: 'Refined second-iteration poster demonstrating attention to micro-typography and polish.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Consistent inner and outer padding throughout',
      'Crisp contrast even on smallest secondary text',
      'Professional visual balance with zero awkward empty pockets',
    ],
    guidanceExample:
      'Zoom out to 25% in Canva—if your eyes bounce around confused, simplify one visual element before exporting.',
    completionRequirements: 'AI Proof Checker confirms studio-grade polish and resolved layout details.',
    constellationPosition: spiralPosition(12, 14),
  },
  {
    id: 'cpd-day-14',
    skillId: 'canva-poster-design',
    day: 14,
    title: 'Create Your Final Portfolio-Ready Design',
    objective: 'Produce your signature showcase poster for your Prooffolio that proves commercial readiness.',
    estimatedMinutes: 60,
    instructions: [
      'Choose the niche you enjoy most (food, events, education, local retail, or eco-brands).',
      'Design your strongest original poster from scratch applying everything learned: 3-level hierarchy, 2-font pairing, 60-30-10 palette, clean margins, and real offer clarity.',
      'Export at high resolution and submit for your Prooffolio capstone review.',
    ],
    deliverable: 'Final capstone portfolio poster image.',
    submissionFormat: 'image',
    acceptanceCriteria: [
      'Instant 3-second clarity on what is offered and who it is for',
      'Disciplined typography, colour balance, and grid alignment',
      'High visual polish worthy of showing to a real client or mentor',
    ],
    guidanceExample:
      'Make sure the poster tells a complete story on its own without needing an extra paragraph of explanation.',
    completionRequirements: 'AI Proof Checker awards Ready verdict for capstone portfolio inclusion.',
    constellationPosition: spiralPosition(13, 14),
  },
];

export const CONTENT_WRITING_MISSIONS: Mission[] = [
  {
    id: 'cw-day-1',
    skillId: 'content-writing',
    day: 1,
    title: 'Understand Clear, Reader-First Writing',
    objective: 'Replace vague, wordy filler with crisp, direct sentences anyone can understand immediately.',
    estimatedMinutes: 30,
    instructions: [
      'Pick a simple everyday topic (e.g., why students should back up notes, or how a solar lantern helps during power cuts).',
      'Write a 100–140 word explanation for a beginner reader.',
      'Keep every sentence under 18 words where possible. Avoid buzzwords like "synergy", "revolutionary", or "unlock your potential".',
    ],
    deliverable: 'A 100–140 word plain-English explanation with short, clear sentences.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      'Length between 90 and 160 words',
      'Short, readable sentences free of unnecessary jargon',
      'Clear main takeaway a reader grasps on the first read',
    ],
    guidanceExample:
      'Instead of "In today’s fast-paced digital landscape, backing up files is paramount," write: "Losing a week of study notes before exams hurts. Keeping one cloud copy takes two minutes and saves hours of rework."',
    completionRequirements: 'AI Proof Checker confirms clarity, brevity, and zero filler fluff.',
    constellationPosition: spiralPosition(0, 14),
  },
  {
    id: 'cw-day-2',
    skillId: 'content-writing',
    day: 2,
    title: 'Write an Engaging Opening Hook',
    objective: 'Hook a reader in the first two sentences using curiosity, a relatable problem, or a surprising fact.',
    estimatedMinutes: 35,
    instructions: [
      'Choose one topic: (a) Managing pocket money as a college student, or (b) Learning graphic design on a budget phone.',
      'Write 3 different opening paragraphs (40–60 words each) for the same topic using 3 styles: 1. Relatable scenario, 2. Specific question, 3. Concrete contrast.',
      'Label each version clearly (Version 1, Version 2, Version 3).',
    ],
    deliverable: 'Three distinct 40–60 word opening hooks for one chosen topic.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      'Provides 3 genuinely different opening approaches',
      'Avoids dictionary-definition openings ("According to Merriam-Webster...")',
      'Immediately establishes why the reader should care',
    ],
    guidanceExample:
      'Relatable scenario: "It is the 18th of the month, and your UPI balance just dropped below ₹200. You did not buy anything expensive—just ten small snacks and auto rides."',
    completionRequirements: 'AI Proof Checker verifies three distinct, compelling hooks.',
    constellationPosition: spiralPosition(1, 14),
  },
  {
    id: 'cw-day-3',
    skillId: 'content-writing',
    day: 3,
    title: 'Write a Short Product Description',
    objective: 'Turn dry product specs into tangible customer benefits in under 120 words.',
    estimatedMinutes: 35,
    instructions: [
      'Pick a real, practical product (e.g., a stainless steel insulated water bottle, a cotton tote bag, or a study desk lamp).',
      'Write a product listing containing: 1 crisp product headline, a 2-sentence benefit-led summary, and 3 scannable bullet points pairing a feature with its benefit.',
      'Include one honest specification line (capacity, material, or battery hours).',
    ],
    deliverable: 'Structured product listing with headline, summary, and 3 feature-benefit bullets.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      'Includes clear headline, short summary, and 3 scannable bullets',
      'Translates features into practical everyday benefits',
      'Specific and truthful without exaggerated miracle claims',
    ],
    guidanceExample:
      'Feature + Benefit: "Double-wall steel insulation — keeps water chilled for 18 hours through afternoon commutes."',
    completionRequirements: 'AI Proof Checker confirms persuasive yet grounded benefit-driven copy.',
    constellationPosition: spiralPosition(2, 14),
  },
  {
    id: 'cw-day-4',
    skillId: 'content-writing',
    day: 4,
    title: 'Practice High-Clarity Headlines',
    objective: 'Craft 8 sharp headlines that promise a clear outcome without clickbait tricks.',
    estimatedMinutes: 35,
    instructions: [
      'Choose a topic: "Starting a Home Bakery" OR "Preparing Notes Faster for Exams".',
      'Write 8 distinct headlines for articles or videos on that topic.',
      'Mix formats: How-to, Numbered list, Mistake-avoidance, and Beginner guide.',
      'Add one sentence at the bottom explaining which headline is strongest and why.',
    ],
    deliverable: '8 headlines across varied formats plus a 1-sentence selection rationale.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      'Contains 8 distinct headlines (not minor word swaps)',
      'Each headline states a specific, believable reader benefit',
      'Includes your brief rationale picking the strongest option',
    ],
    guidanceExample:
      'Weak: "Baking Tips for You." Strong: "How to Price Your First 10 Home-Baked Cakes Without Losing Money."',
    completionRequirements: 'AI Proof Checker validates variety, specificity, and non-clickbait clarity.',
    constellationPosition: spiralPosition(3, 14),
  },
  {
    id: 'cw-day-5',
    skillId: 'content-writing',
    day: 5,
    title: 'Write a Social Media Caption That Converts',
    objective: 'Structure a short Instagram or LinkedIn caption: Hook → Value → Soft Call-to-Action.',
    estimatedMinutes: 35,
    instructions: [
      'Write a 70–120 word social caption for a small Indian stationery brand launching recycled-paper notebooks.',
      'Line 1 must hook scrollers before the "See more" fold.',
      'Middle lines give 2 concrete reasons people love the product.',
      'End with a natural, non-pushy CTA (e.g., asking a question or inviting readers to check the link/catalogue) + max 4 relevant hashtags.',
    ],
    deliverable: '70–120 word social caption following Hook → Value → CTA.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      'Strong first-line hook that earns the click',
      'Clean line breaks for easy mobile reading',
      'Natural CTA and restrained hashtags (max 5)',
    ],
    guidanceExample:
      'Short paragraphs of 1–2 lines each make mobile captions dramatically easier to read than a single dense block.',
    completionRequirements: 'AI Proof Checker confirms mobile pacing, clear value, and natural CTA.',
    constellationPosition: spiralPosition(4, 14),
  },
  {
    id: 'cw-day-6',
    skillId: 'content-writing',
    day: 6,
    title: 'Write a Structured Informative Article',
    objective: 'Organize ideas cleanly using subheadings so busy readers can skim and still learn.',
    estimatedMinutes: 45,
    instructions: [
      'Write a 250–350 word practical mini-guide on "How to Spot Fake Online Job Offers as a Student" or "3 Practical Ways to Reduce Screen Fatigue While Studying".',
      'Include: Title, 2-sentence intro, 3 clear subheadings with concise paragraphs, and a 1-sentence wrap-up.',
    ],
    deliverable: '250–350 word structured mini-article with 3 clear subheadings.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      'Word count roughly 220–400 words with clear title',
      '3 descriptive subheadings dividing distinct points',
      'Accurate, helpful, practical advice with smooth transitions',
    ],
    guidanceExample:
      'Use action-oriented subheadings like "1. Never pay a registration fee upfront" instead of vague labels like "Point 1".',
    completionRequirements: 'AI Proof Checker verifies logical structure, helpfulness, and scannability.',
    constellationPosition: spiralPosition(5, 14),
  },
  {
    id: 'cw-day-7',
    skillId: 'content-writing',
    day: 7,
    title: 'Edit and Tighten Existing Writing',
    objective: 'Develop editorial discipline by cutting fluff and fixing passive, repetitive phrasing.',
    estimatedMinutes: 40,
    instructions: [
      'Take this bloated draft and rewrite it cleanly in 70–95 words without losing any key fact:',
      '"In the modern world of today, our tuition centre which is called BrightMind Academy is very dedicated to basically helping Class 9 and 10 students who are struggling with Mathematics and Science subjects. We have very experienced teachers who take small batches of only 12 students at a time so that every single student gets proper personal attention and weekly practice tests are also conducted on every Saturday morning."',
      'Also list 2 specific edits you made and why.',
    ],
    deliverable: 'Tightened 70–95 word rewrite preserving all facts + 2 edit notes.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      'Retains all key facts (BrightMind Academy, Class 9 & 10, Maths & Science, max 12 students, Saturday tests)',
      'Significantly tighter, active, and natural tone',
      'Includes 2 brief notes explaining what clutter you removed',
    ],
    guidanceExample:
      'Cut phrases like "In the modern world of today" and "which is called" immediately—they add words without adding meaning.',
    completionRequirements: 'AI Proof Checker confirms accurate fact retention and crisp editing.',
    constellationPosition: spiralPosition(6, 14),
  },
  {
    id: 'cw-day-8',
    skillId: 'content-writing',
    day: 8,
    title: 'Write a Trustworthy Business Introduction',
    objective: 'Craft an "About Us" / business intro page for a real-world style local venture.',
    estimatedMinutes: 45,
    instructions: [
      'Write a 150–220 word "About Us" introduction for a fictional local business—such as a neighbourhood bicycle repair workshop, a homemade pickle brand, or a community library.',
      'Cover: Who runs it, what problem they noticed locally, what makes their service reliable, and who they serve.',
      'Avoid hollow boasts like "World’s #1 leading pioneer". Sound human and trustworthy.',
    ],
    deliverable: '150–220 word human-centered business introduction.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      'Warm, credible local voice free of empty corporate clichés',
      'Clearly states who they help and why customers trust them',
      'Well-paced 2–3 short paragraphs',
    ],
    guidanceExample:
      'Specific details build trust: "Started in 2022 with two sewing machines in a spare room..." beats "We strive for excellence."',
    completionRequirements: 'AI Proof Checker confirms authenticity, clarity, and audience focus.',
    constellationPosition: spiralPosition(7, 14),
  },
  {
    id: 'cw-day-9',
    skillId: 'content-writing',
    day: 9,
    title: 'Write a Promotional Launch Post',
    objective: 'Announce a limited-seat workshop or seasonal offer clearly and persuasively without hype.',
    estimatedMinutes: 40,
    instructions: [
      'Write a 120–170 word promotional announcement for a weekend "Smartphone Photography Basics" workshop priced at ₹249 (15 seats max).',
      'Include: Who it is for, 3 practical things attendees will learn, date/seat limit, and how to reserve a spot (use placeholder contact).',
    ],
    deliverable: '120–170 word workshop launch post with concrete takeaways and CTA.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      'Clearly states target audience and ₹249 / 15-seat detail',
      'Lists 3 specific practical skills learned (not vague promises)',
      'Honest urgency without deceptive pressure',
    ],
    guidanceExample:
      'Spell out tangible outcomes: "How to shoot sharp food photos near a window without buying extra lights."',
    completionRequirements: 'AI Proof Checker verifies complete offer details and honest persuasion.',
    constellationPosition: spiralPosition(8, 14),
  },
  {
    id: 'cw-day-10',
    skillId: 'content-writing',
    day: 10,
    title: 'Explain a Product or Service Simply',
    objective: 'Break down a slightly technical or unfamiliar service into plain language for first-time buyers.',
    estimatedMinutes: 45,
    instructions: [
      'Choose one: "How Cloud Storage Works for Family Photos" OR "What a Website Speed Audit Actually Fixes for a Shop".',
      'Write a 180–240 word explanation for someone who has never heard of it before.',
      'Use one everyday analogy and finish with a 3-step "How it works" summary.',
    ],
    deliverable: '180–240 word jargon-free explainer with an analogy and 3-step breakdown.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      'Zero unexplained technical jargon',
      'Includes an accurate, helpful everyday analogy',
      'Ends with a clean 3-step summary',
    ],
    guidanceExample:
      'Think of explaining to an uncle or grandparent—clear respect without talking down.',
    completionRequirements: 'AI Proof Checker confirms crystal-clear plain-language explanation.',
    constellationPosition: spiralPosition(9, 14),
  },
  {
    id: 'cw-day-11',
    skillId: 'content-writing',
    day: 11,
    title: 'Write a Complete Short Blog Article',
    objective: 'Produce a cohesive 350–450 word blog post from headline to conclusion independently.',
    estimatedMinutes: 50,
    instructions: [
      'Topic: "Why Small Neighbourhood Shops Need a Clean Google Maps Profile (And 4 Things to Check Today)".',
      'Include: Engaging headline, problem-focused intro, 4 numbered practical tips with brief examples, and a crisp closing takeaway.',
    ],
    deliverable: '350–450 word structured blog article.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      'Word count between 320 and 500 words',
      'Strong hook, 4 concrete actionable tips, and clean conclusion',
      'Consistent helpful tone suited to a small-business reader',
    ],
    guidanceExample:
      'Mention practical details like accurate opening hours, clear storefront photos, and responding politely to customer questions.',
    completionRequirements: 'AI Proof Checker validates article depth, structure, and real-world usefulness.',
    constellationPosition: spiralPosition(10, 14),
  },
  {
    id: 'cw-day-12',
    skillId: 'content-writing',
    day: 12,
    title: 'Create a Complete Client Content Package',
    objective: 'Deliver multiple coordinated content pieces for a single brand voice.',
    estimatedMinutes: 55,
    instructions: [
      'Brand: "Sankalp Millet Snacks" (affordable roasted millet mixes for students & commuters).',
      'Deliver 3 coordinated pieces in one submission: (1) A 40-word Website Hero blurb, (2) An 80-word Instagram launch caption, and (3) A 60-word WhatsApp broadcast message for repeat buyers.',
      'Maintain a consistent upbeat, practical voice across all three.',
    ],
    deliverable: 'Three-part brand content package for Sankalp Millet Snacks.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      'All 3 pieces clearly labeled and formatted for their channel',
      'Consistent brand voice across website, Instagram, and WhatsApp',
      'Highlights affordability, crunch/taste, and everyday convenience',
    ],
    guidanceExample:
      'Notice how WhatsApp messages should feel conversational and direct, while website hero copy is ultra-crisp.',
    completionRequirements: 'AI Proof Checker confirms multi-channel adaptability and unified brand tone.',
    constellationPosition: spiralPosition(11, 14),
  },
  {
    id: 'cw-day-13',
    skillId: 'content-writing',
    day: 13,
    title: 'Refine & Polish Writing Using AI Feedback',
    objective: 'Elevate a draft from "good enough" to publication-ready by sharpening verbs and rhythm.',
    estimatedMinutes: 45,
    instructions: [
      'Take your Day 11 blog article or Day 12 content package.',
      'Audit every paragraph: replace weak "is/are/very" phrasing with active verbs, cut repetitive words, and ensure every transition flows smoothly.',
      'Submit your upgraded revision along with 2 lines noting what you improved.',
    ],
    deliverable: 'Polished v2 writing piece with 2 brief revision notes.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      'Noticeably sharper verbs and tighter phrasing',
      'Smooth transitions between sections',
      'Zero spelling/punctuation slips or awkward repetition',
    ],
    guidanceExample:
      'Read your draft out loud once—anywhere you stumble for breath needs a period or shorter clause.',
    completionRequirements: 'AI Proof Checker confirms publication-level polish and self-editing skill.',
    constellationPosition: spiralPosition(12, 14),
  },
  {
    id: 'cw-day-14',
    skillId: 'content-writing',
    day: 14,
    title: 'Create Your Final Portfolio-Ready Article',
    objective: 'Author a signature 400–550 word showcase article worthy of sharing with prospective clients.',
    estimatedMinutes: 60,
    instructions: [
      'Choose a niche you would genuinely enjoy writing for (local businesses, student productivity, personal tech, eco-living, or food culture).',
      'Write a 400–550 word original article with: Compelling headline, vivid opening hook, 3–4 well-developed subheadings with concrete examples, and a memorable ending.',
      'Proofread carefully before submitting to your Prooffolio capstone.',
    ],
    deliverable: 'Final 400–550 word capstone portfolio article.',
    submissionFormat: 'text',
    acceptanceCriteria: [
      '400–550 words of original, deeply structured writing',
      'Captivating hook, clear subheadings, and concrete real-world examples',
      'Clean grammar, strong voice, and zero fluff',
    ],
    guidanceExample:
      'A great portfolio article shows a client two things immediately: you can research clearly, and you respect the reader’s time.',
    completionRequirements: 'AI Proof Checker awards Ready verdict for capstone portfolio inclusion.',
    constellationPosition: spiralPosition(13, 14),
  },
];

export const ALL_MISSIONS: Mission[] = [...CANVA_MISSIONS, ...CONTENT_WRITING_MISSIONS];

export function getMissionsBySkill(skillId: SkillId): Mission[] {
  return ALL_MISSIONS.filter((m) => m.skillId === skillId).sort((a, b) => a.day - b.day);
}

export function getMissionById(missionId: string): Mission | undefined {
  return ALL_MISSIONS.find((m) => m.id === missionId);
}
