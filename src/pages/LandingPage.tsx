import React, { Suspense, lazy, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Mail, Play, ShieldCheck, Sparkles } from 'lucide-react';
import { WatchIntroButton } from '../components/intro/WatchIntroButton.tsx';
import { CosmicBackground } from '../components/ui/CosmicBackground.tsx';
import { Glass3DCard } from '../components/ui/Glass3DCard.tsx';
import { MagneticButton } from '../components/ui/MagneticButton.tsx';
import { NeuralCoreIndicator } from '../components/ui/NeuralCoreIndicator.tsx';
import { Pratibha3DIcon } from '../components/ui/Pratibha3DIcon.tsx';
import { useIntroPlayer } from '../hooks/useIntroPlayer.tsx';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
import {
  BUSINESS_POLICY_LINKS,
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_MAILTO,
  OFFICIAL_BUSINESS_NAME,
} from '../lib/businessContact.ts';
import { shouldShowCinematicIntro } from '../lib/visualStateRules.ts';
import { FEATURED_PUBLIC_SEO_LINKS } from '../lib/seoConfig.ts';
import { SEEDED_BLOG_ARTICLES } from '../data/blogArticles.ts';

const HeroEarthScene = lazy(() => import('../components/three/HeroEarthScene.tsx'));

// Tracks whether the intro has already auto-opened during this page load/visit
// so navigating back to "/" in the same session won't re-trigger it unexpectedly.
let hasAutoOpenedIntroThisVisit = false;

export default function LandingPage() {
  const { state } = usePratibhaStore();
  const { openIntro } = useIntroPlayer();
  const location = useLocation();
  const navigate = useNavigate();
  const hasExistingProfile = Boolean(state.user?.selectedSkillId);
  const scrollProgressRef = useRef(0);

  useEffect(() => {
    if (location.search.includes('intro=1')) {
      hasAutoOpenedIntroThisVisit = true;
      openIntro();
      navigate('/', { replace: true });
      return;
    }

    if (
      shouldShowCinematicIntro({
        search: location.search,
        hasSeenStored: hasAutoOpenedIntroThisVisit,
        reducedMotion: state.preferences.reducedMotion,
      })
    ) {
      hasAutoOpenedIntroThisVisit = true;
      openIntro();
    }
  }, [location.search, navigate, openIntro, state.preferences.reducedMotion]);

  useEffect(() => {
    const updateScroll = () => {
      const maxRange = Math.max(window.innerHeight * 1.15, 650);
      scrollProgressRef.current = Math.min(1, Math.max(0, window.scrollY / maxRange));
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, []);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#050816] text-[#F8FAFC]">
      <CosmicBackground variant="landing" reducedMotion={state.preferences.reducedMotion} />

      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050816]/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="font-display text-xl font-extrabold tracking-tight pratibha-chrome-text whitespace-nowrap shrink-0"
          >
            PRATIBHA
          </Link>

          <nav
            className="hidden items-center gap-6 text-sm font-medium text-slate-300 md:flex"
            aria-label="Landing Navigation"
          >
            <a href="#how-it-works" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#constellation" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
              Constellation
            </a>
            <a href="#proof-checker" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
              Proof Checker
            </a>
            <Link
              to="/skill-library"
              className="transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              Skills
            </Link>
            <Link
              to="/blog"
              className="transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              Blog
            </Link>
            <Link
              to={hasExistingProfile ? '/dashboard' : '/missions'}
              className="transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              Workspace
            </Link>
            <Link
              to="/pro"
              className="transition-colors hover:text-cyan-300 whitespace-nowrap shrink-0"
            >
              PRATIBHA PRO
            </Link>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              to={hasExistingProfile ? '/dashboard' : '/onboarding'}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-sm font-semibold text-white transition-all hover:brightness-110 whitespace-nowrap shrink-0"
            >
              <span>{hasExistingProfile ? 'Open Dashboard' : 'Begin Your Journey'}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 mx-auto max-w-6xl px-4 pt-10 pb-16 sm:px-6 lg:px-8 lg:pt-16 lg:pb-24">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-sm font-semibold tracking-wide text-cyan-300">
              प्रतिभा · YOUR TALENT. YOUR UNIVERSE.
            </p>
            <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.2rem] lg:leading-[1.08] [text-wrap:balance]">
              <span className="pratibha-chrome-text">PRATIBHA BY PALIWAL</span>
              <span className="mt-2 block text-2xl font-bold text-white sm:text-3xl lg:text-[2.1rem] lg:leading-[1.18]">
                Learn Skills &amp; Build Your Future
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              An online learning platform helping students and beginners learn practical skills,
              explore AI tools, understand website development, build real projects, and discover
              beginner-friendly earning opportunities.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <MagneticButton
                to="/onboarding"
                className="min-h-[46px] rounded-xl bg-gradient-to-r from-[#7C3AED] via-indigo-600 to-[#0891B2] px-6 py-3 text-sm font-semibold text-white whitespace-nowrap"
              >
                <span>Begin Your Journey</span>
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
              <WatchIntroButton onClick={openIntro} variant="hero" />
              <a
                href="#how-it-works"
                className="inline-flex min-h-[44px] items-center px-2 text-sm font-medium text-slate-300 underline decoration-white/25 underline-offset-4 transition-colors hover:text-cyan-300 hover:decoration-cyan-400/60 whitespace-nowrap"
              >
                Explore How It Works
              </a>
            </div>

            <p className="mt-6 text-xs text-slate-400">
              Built for honest skill development — no fake income guarantees, no passive video marathons.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-[340px] w-full overflow-hidden rounded-3xl border border-cyan-400/20 bg-[#050816] shadow-[0_24px_70px_-24px_rgba(34,211,238,0.35)] sm:h-[460px]">
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center text-sm text-slate-400">
                    Loading 3D Planet Earth...
                  </div>
                }
              >
                <HeroEarthScene
                  reducedMotion={state.preferences.reducedMotion}
                  scrollProgressRef={scrollProgressRef}
                  showOrbitingNodes={!state.preferences.reducedMotion}
                />
              </Suspense>
            </div>
            <p className="mt-3 text-center text-xs text-slate-400">
              Interactive 3D Planet Earth &amp; Orbital Skill Nodes · Illuminated markers across India are illustrative representations of learners building abilities.
            </p>
          </div>
        </div>
      </section>

      {/* Three Steps: Discover -> Build -> Prove */}
      <section
        id="how-it-works"
        className="relative z-10 border-t border-white/10 bg-[#080C1F]/65 py-16 lg:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-cyan-300">DISCOVER → BUILD → PROVE → OPPORTUNITY</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
              From First Principles to Demonstrable Ability
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <Glass3DCard forceDark accent="cyan" className="p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-sm font-semibold text-cyan-300">01</span>
                <Pratibha3DIcon name="skills" size="md" active />
              </div>
              <h3 className="mt-4 font-display text-xl font-semibold text-white">Discover</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Find a practical skill suited to your interests, device, and daily schedule through
                Skill DNA onboarding powered by AI matching.
              </p>
            </Glass3DCard>

            <Glass3DCard forceDark accent="violet" className="p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-sm font-semibold text-cyan-300">02</span>
                <Pratibha3DIcon name="missions" size="md" active />
              </div>
              <h3 className="mt-4 font-display text-xl font-semibold text-white">Build</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Complete real-world missions with practical deliverables across a 14-day guided path
                using EKAGRA deep focus sessions.
              </p>
            </Glass3DCard>

            <Glass3DCard forceDark accent="emerald" className="p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-sm font-semibold text-cyan-300">03</span>
                <Pratibha3DIcon name="portfolio" size="md" active />
              </div>
              <h3 className="mt-4 font-display text-xl font-semibold text-white">Prove</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Build a dimensional Prooffolio that demonstrates what you can actually produce—verified
                against explicit mission criteria, never passive quizzes.
              </p>
            </Glass3DCard>
          </div>
        </div>
      </section>

      {/* Skill Constellation Preview */}
      <section id="constellation" className="relative z-10 border-t border-white/10 py-16 lg:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <p className="text-sm font-semibold text-cyan-300">Skill Constellation</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
              Watch Real Ability Illuminate Step by Step
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
              Every completed mission lights up a star in your interactive 3D constellation and
              connects related milestones. Locked missions stay dim until you earn a Ready verdict
              on the previous deliverable—so your constellation always reflects genuine ability.
            </p>
            <div className="mt-6 space-y-2.5 text-sm text-slate-300">
              <p>· Interactive 3D orbital view with instant 2D map fallback</p>
              <p>· Click any star node to inspect instructions or resume a draft</p>
              <p>· Two complete 14-day paths: Canva Poster Design &amp; Content Writing</p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <Glass3DCard forceDark accent="cyan" className="p-6">
              <div style={{ transform: 'perspective(1000px) rotateX(10deg)' }}>
                <svg
                  viewBox="0 0 640 245"
                  className="h-56 w-full overflow-visible"
                  role="img"
                  aria-label="Skill Constellation progression preview"
                >
                  <defs>
                    <radialGradient id="lp-deck-glow" cx="50%" cy="62%" r="54%">
                      <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.22" />
                      <stop offset="58%" stopColor="#7C3AED" stopOpacity="0.12" />
                      <stop offset="100%" stopColor="#050816" stopOpacity="0" />
                    </radialGradient>
                    <radialGradient id="lp-orb-lit" cx="32%" cy="28%" r="72%">
                      <stop offset="0%" stopColor="#F0FDFA" />
                      <stop offset="30%" stopColor="#67E8F9" />
                      <stop offset="70%" stopColor="#0891B2" />
                      <stop offset="100%" stopColor="#0F172A" />
                    </radialGradient>
                    <radialGradient id="lp-orb-active" cx="32%" cy="28%" r="72%">
                      <stop offset="0%" stopColor="#F5F3FF" />
                      <stop offset="32%" stopColor="#C4B5FD" />
                      <stop offset="70%" stopColor="#7C3AED" />
                      <stop offset="100%" stopColor="#1E1B4B" />
                    </radialGradient>
                    <radialGradient id="lp-orb-locked" cx="34%" cy="30%" r="70%">
                      <stop offset="0%" stopColor="#64748B" />
                      <stop offset="48%" stopColor="#334155" />
                      <stop offset="100%" stopColor="#0F172A" />
                    </radialGradient>
                  </defs>

                  {/* Perspective Orbital Floor Deck */}
                  <ellipse cx="320" cy="176" rx="295" ry="52" fill="url(#lp-deck-glow)" />
                  <ellipse
                    cx="320"
                    cy="176"
                    rx="288"
                    ry="48"
                    fill="none"
                    stroke="#22D3EE"
                    strokeOpacity="0.22"
                    strokeWidth="1"
                  />
                  <ellipse
                    cx="320"
                    cy="176"
                    rx="185"
                    ry="28"
                    fill="none"
                    stroke="#7C3AED"
                    strokeOpacity="0.24"
                    strokeWidth="1"
                    strokeDasharray="4 5"
                  />

                  {/* Floor Shadow Path & Elevated Connecting Beams */}
                  <path
                    d="M 55 182 Q 100 164 145 148 Q 192 162 240 176 Q 288 158 335 142 Q 385 156 435 170 Q 490 154 545 140"
                    fill="none"
                    stroke="#020617"
                    strokeOpacity="0.6"
                    strokeWidth="5"
                  />

                  <path d="M 55 130 Q 100 94 145 86" fill="none" stroke="#22D3EE" strokeWidth="5" strokeOpacity="0.22" />
                  <path d="M 55 130 Q 100 94 145 86" fill="none" stroke="#22D3EE" strokeWidth="2.5" />

                  <path d="M 145 86 Q 192 104 240 120" fill="none" stroke="#22D3EE" strokeWidth="5" strokeOpacity="0.22" />
                  <path d="M 145 86 Q 192 104 240 120" fill="none" stroke="#22D3EE" strokeWidth="2.5" />

                  <path d="M 240 120 Q 288 86 335 74" fill="none" stroke="#8B5CF6" strokeWidth="5" strokeOpacity="0.24" />
                  <path d="M 240 120 Q 288 86 335 74" fill="none" stroke="#A78BFA" strokeWidth="2.2" />

                  <path
                    d="M 335 74 Q 385 106 435 140"
                    fill="none"
                    stroke="#334155"
                    strokeWidth="1.6"
                    strokeDasharray="5 5"
                  />
                  <path
                    d="M 435 140 Q 490 124 545 112"
                    fill="none"
                    stroke="#334155"
                    strokeWidth="1.6"
                    strokeDasharray="5 5"
                  />

                  {[
                    { x: 55, y: 130, floorY: 182, label: 'Day 1', state: 'lit' },
                    { x: 145, y: 86, floorY: 148, label: 'Day 2', state: 'lit' },
                    { x: 240, y: 120, floorY: 176, label: 'Day 3', state: 'lit' },
                    { x: 335, y: 74, floorY: 142, label: 'Day 4 (Active)', state: 'active' },
                    { x: 435, y: 140, floorY: 170, label: 'Day 5', state: 'locked' },
                    { x: 545, y: 112, floorY: 140, label: 'Day 14', state: 'locked' },
                  ].map((pt) => (
                    <g key={pt.label}>
                      {/* Floor Shadow Ellipse + Elevation Tether */}
                      <ellipse
                        cx={pt.x}
                        cy={pt.floorY}
                        rx={pt.state === 'locked' ? 10 : 14}
                        ry={pt.state === 'locked' ? 3.5 : 5}
                        fill="#020617"
                        opacity="0.78"
                      />
                      <line
                        x1={pt.x}
                        y1={pt.y + 10}
                        x2={pt.x}
                        y2={pt.floorY}
                        stroke={pt.state === 'lit' ? '#22D3EE' : pt.state === 'active' ? '#A78BFA' : '#475569'}
                        strokeOpacity={pt.state === 'locked' ? 0.3 : 0.55}
                        strokeWidth="1.2"
                        strokeDasharray="2.5 3"
                      />

                      {(pt.state === 'active' || pt.state === 'lit') && (
                        <ellipse
                          cx={pt.x}
                          cy={pt.y}
                          rx={pt.state === 'active' ? 21 : 17}
                          ry={pt.state === 'active' ? 8 : 6.5}
                          transform={`rotate(-20 ${pt.x} ${pt.y})`}
                          fill="none"
                          stroke={pt.state === 'active' ? '#C4B5FD' : '#67E8F9'}
                          strokeWidth={pt.state === 'active' ? 1.6 : 1.1}
                          strokeOpacity={pt.state === 'active' ? 0.9 : 0.55}
                        />
                      )}

                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={pt.state === 'active' ? 13 : pt.state === 'lit' ? 11.5 : 9.5}
                        fill={
                          pt.state === 'lit'
                            ? 'url(#lp-orb-lit)'
                            : pt.state === 'active'
                              ? 'url(#lp-orb-active)'
                              : 'url(#lp-orb-locked)'
                        }
                        stroke="#050816"
                        strokeWidth={1.8}
                      />

                      <ellipse
                        cx={pt.x - 3.2}
                        cy={pt.y - 3.5}
                        rx={3.6}
                        ry={2}
                        transform={`rotate(-28 ${pt.x - 3.2} ${pt.y - 3.5})`}
                        fill="#FFFFFF"
                        opacity={pt.state === 'locked' ? 0.2 : 0.6}
                      />

                      <text
                        x={pt.x}
                        y={pt.floorY + 20}
                        textAnchor="middle"
                        fill={pt.state === 'locked' ? '#64748B' : '#E2E8F0'}
                        fontSize="11"
                        fontWeight={pt.state === 'active' ? '700' : '500'}
                      >
                        {pt.label}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            </Glass3DCard>
          </div>
        </div>
      </section>

      {/* AI Proof Checker Feature */}
      <section
        id="proof-checker"
        className="relative z-10 border-t border-white/10 bg-[#080C1F]/65 py-16 lg:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <Glass3DCard forceDark accent="violet" className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <NeuralCoreIndicator label="AI Proof Checker Sample" active />
                  <span className="text-xs font-semibold text-amber-300">Verdict: Almost there</span>
                </div>
                <p className="mt-4 text-sm text-slate-300">
                  Your poster headline stands out clearly against the dark navy surface, and your
                  date/time block is easy to scan. However, the registration call-to-action sits too
                  close to the bottom margin and lacks contrast.
                </p>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-cyan-300">Observed Strengths</p>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                      <li>· Strong headline-to-body size ratio</li>
                      <li>· Uncluttered layout with clean breathing room</li>
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-amber-300">Actionable Next Steps</p>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                      <li>· Move CTA up by 24px for cleaner bottom margin</li>
                      <li>· Switch CTA text to crisp white on violet</li>
                    </ul>
                  </div>
                </div>
              </Glass3DCard>
            </div>

            <div className="lg:col-span-6">
              <p className="text-sm font-semibold text-cyan-300">AI Proof Checker</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                Honest Critique Before You Ever Pitch a Client
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                Submit real poster images or written deliverables. Gemini evaluates your actual work
                against each mission&apos;s acceptance criteria—highlighting genuine strengths,
                pinpointing what needs improvement, and tracking every revision until your project
                earns Ready status.
              </p>
              <div className="mt-6 flex items-start gap-3 text-xs text-slate-400">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                <span>
                  Safe for young learners: PRATIBHA encourages involving a parent or guardian before
                  contacting clients or receiving payments.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative z-10 border-t border-white/10 py-16 lg:py-20">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <Sparkles className="mx-auto h-6 w-6 text-cyan-300" />
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white">
            Start Building Proof Today
          </h2>
          <p className="mt-3 text-sm text-slate-300 sm:text-base">
            Answer a few questions in Skill DNA to receive your personalized path and unlock Day 1.
          </p>
          <div className="mt-7">
            <MagneticButton
              to="/onboarding"
              className="min-h-[46px] rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-7 py-3 text-sm font-semibold text-white"
            >
              <span>Begin Your Journey</span>
              <ArrowRight className="h-4 w-4" />
            </MagneticButton>
          </div>
        </div>
      </section>

      {/* Explore Public Learning Paths (Descriptive Internal Links) */}
      <section className="relative z-10 border-t border-white/10 bg-[#080C1F]/60 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Explore PRATIBHA BY PALIWAL
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-white">
              Structured Paths to Learn Digital Skills
            </h2>
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                to: '/skill-library',
                title: '90 Practical Digital Skill Paths',
                desc: 'Browse beginner-to-advanced courses across design, writing, coding, AI, and marketing.',
              },
              {
                to: '/earning-roadmap',
                title: 'Beginner Earning Roadmaps',
                desc: 'Step-by-step roadmaps covering realistic services, practice projects, and safe platforms.',
              },
              {
                to: '/blog',
                title: 'Learning Guides & Blog',
                desc: 'Practical articles on digital skill development, AI tools, and building proof-backed portfolios.',
              },
              {
                to: '/masterclass',
                title: '15-Day Creative Masterclass',
                desc: 'A guided 15-day project track from fundamentals to a finished portfolio piece.',
              },
              {
                to: '/software-masterclass',
                title: 'AI Software Builder Masterclass',
                desc: 'Plan, build, test, and deploy real software projects with AI-assisted workflows.',
              },
              {
                to: '/business-opportunities',
                title: 'Beginner Business Opportunities',
                desc: 'Explore practical digital service ideas and local business offers suited for beginners.',
              },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="group rounded-2xl border border-white/10 bg-[#0B1120]/80 p-5 transition-colors hover:border-cyan-400/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-white group-hover:text-cyan-200">
                    {item.title}
                  </h3>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-cyan-300" />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{item.desc}</p>
              </Link>
            ))}
          </div>

          <div className="mt-8 grid gap-6 border-t border-white/10 pt-6 text-xs sm:grid-cols-3">
            <div>
              <p className="font-semibold text-cyan-300">Featured Skill Paths</p>
              <ul className="mt-2.5 space-y-1.5 text-slate-400">
                {FEATURED_PUBLIC_SEO_LINKS.skills.map((item) => (
                  <li key={item.path}>
                    <Link to={item.path} className="transition-colors hover:text-cyan-200 hover:underline">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-cyan-300">Beginner Earning Roadmaps</p>
              <ul className="mt-2.5 space-y-1.5 text-slate-400">
                {FEATURED_PUBLIC_SEO_LINKS.roadmaps.map((item) => (
                  <li key={item.path}>
                    <Link to={item.path} className="transition-colors hover:text-cyan-200 hover:underline">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-cyan-300">Published Learning Guides</p>
              <ul className="mt-2.5 space-y-1.5 text-slate-400">
                {SEEDED_BLOG_ARTICLES.map((article) => (
                  <li key={article.slug}>
                    <Link to={`/blog/${article.slug}`} className="transition-colors hover:text-cyan-200 hover:underline">
                      {article.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-300">
            <Link to="/about" className="underline decoration-white/20 underline-offset-4 hover:text-cyan-300">
              About PRATIBHA BY PALIWAL
            </Link>
            <Link to="/about#founder" className="underline decoration-white/20 underline-offset-4 hover:text-cyan-300">
              Founder: Raghav Paliwal (created at age 11)
            </Link>
            <Link to="/investment-academy" className="underline decoration-white/20 underline-offset-4 hover:text-cyan-300">
              Personal Finance Literacy Basics
            </Link>
            <Link to="/pro" className="underline decoration-white/20 underline-offset-4 hover:text-cyan-300">
              Compare Free &amp; PRATIBHA PRO Plans
            </Link>
            <Link to="/school-pilot" className="underline decoration-white/20 underline-offset-4 hover:text-cyan-300">
              School &amp; College Pilot Program
            </Link>
            <Link to="/contact" className="underline decoration-white/20 underline-offset-4 hover:text-cyan-300">
              Contact the PRATIBHA Team
            </Link>
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/10 bg-[#050816]/85 py-8 text-xs text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 px-4 sm:px-6 lg:flex-row lg:px-8">
          <div className="flex flex-col items-center gap-2 text-center lg:items-start lg:text-left">
            <span className="font-medium text-slate-300">
              PRATIBHA BY PALIWAL (प्रतिभा) · Learn Skills &amp; Build Your Future
            </span>
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 lg:justify-start">
              <span className="text-slate-400">Official Business Contact:</span>
              <span className="font-semibold text-slate-200">{OFFICIAL_BUSINESS_NAME}</span>
              <span className="text-slate-600">·</span>
              <a
                href={OFFICIAL_BUSINESS_MAILTO}
                className="inline-flex items-center gap-1.5 text-cyan-300 underline decoration-cyan-400/35 underline-offset-4 transition-colors hover:text-cyan-200"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{OFFICIAL_BUSINESS_EMAIL}</span>
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link to="/about" className="transition-colors hover:text-cyan-300 whitespace-nowrap">
              About
            </Link>
            <Link to="/skill-library" className="transition-colors hover:text-cyan-300 whitespace-nowrap">
              Skill Library
            </Link>
            <Link to="/earning-roadmap" className="transition-colors hover:text-cyan-300 whitespace-nowrap">
              Earning Roadmaps
            </Link>
            <Link to="/blog" className="transition-colors hover:text-cyan-300 whitespace-nowrap">
              Blog &amp; Guides
            </Link>
            <Link to="/masterclass" className="transition-colors hover:text-cyan-300 whitespace-nowrap">
              Masterclass
            </Link>
            <Link to="/school-pilot" className="transition-colors hover:text-cyan-300 whitespace-nowrap">
              School Pilot
            </Link>
            {BUSINESS_POLICY_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="transition-colors hover:text-cyan-300 whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={openIntro}
              className="inline-flex items-center gap-1 text-slate-400 transition-colors hover:text-cyan-300 whitespace-nowrap"
            >
              <Play className="h-3 w-3" />
              <span>Replay Intro</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
