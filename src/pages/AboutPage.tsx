import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  FolderCheck,
  Globe,
  Layers,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { BusinessContactPageLayout } from '../components/legal/BusinessContactPageLayout.tsx';
import {
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_MAILTO,
  OFFICIAL_BUSINESS_NAME,
} from '../lib/businessContact.ts';
import {
  DEFAULT_PRODUCTION_SITE_URL,
  FEATURED_PUBLIC_SEO_LINKS,
  SEO_BRAND_LOCATION_LABEL,
  SEO_FOUNDER_DESCRIPTION,
  SEO_FOUNDER_NAME,
  SEO_HOMEPAGE_INTRO,
  SEO_SITE_NAME,
} from '../lib/seoConfig.ts';
import { SEEDED_BLOG_ARTICLES } from '../data/blogArticles.ts';

const PLATFORM_FEATURES = [
  {
    title: 'Skill DNA Onboarding & Matching',
    description:
      'Helps students and beginners select a practical skill path aligned with their interests, device access, and daily schedule.',
    to: '/onboarding',
    icon: Compass,
    accent: 'text-cyan-300',
  },
  {
    title: '90 Structured Digital Skill Paths',
    description:
      'Curated beginner-to-advanced tracks spanning design, content writing, coding, AI workflows, marketing, and business fundamentals.',
    to: '/skill-library',
    icon: Layers,
    accent: 'text-violet-300',
  },
  {
    title: '14-Day Practical Missions & EKAGRA Focus',
    description:
      'Hands-on project missions with clear deliverables rather than passive video marathons, supported by deep-focus study sessions.',
    to: '/missions',
    icon: Sparkles,
    accent: 'text-amber-300',
  },
  {
    title: 'AI Proof Checker & Prooffolio',
    description:
      'Actionable rubric-based feedback on submitted work so learners refine real deliverables and build a proof-backed portfolio.',
    to: '/prooffolio',
    icon: FolderCheck,
    accent: 'text-emerald-300',
  },
  {
    title: 'Beginner Earning Roadmaps',
    description:
      'Clear explanations of realistic services, practice projects, and safe platforms without exaggerated income promises.',
    to: '/earning-roadmap',
    icon: Globe,
    accent: 'text-cyan-300',
  },
  {
    title: 'Educational Blog & Masterclasses',
    description:
      'Original beginner learning guides, the 15-day creative masterclass, and the AI Software Builder masterclass.',
    to: '/blog',
    icon: BookOpen,
    accent: 'text-violet-300',
  },
] as const;

export default function AboutPage() {
  return (
    <BusinessContactPageLayout
      eyebrow="Official Brand Overview"
      title={`About ${SEO_SITE_NAME}`}
      subtitle={SEO_HOMEPAGE_INTRO}
    >
      {/* Official Identity Summary */}
      <section className="rounded-2xl border border-cyan-500/25 bg-[#0B1024]/95 p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-white">Official Brand Identity</h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          <strong>{SEO_SITE_NAME}</strong> (also referred to as <strong>PRATIBHA</strong>) is an
          online learning and practical-skills platform—not the name of an individual—created by{' '}
          <strong>{SEO_FOUNDER_NAME}</strong> at age 11 to help students and beginners learn useful
          digital skills, explore realistic earning opportunities, and build real-world projects.
        </p>

        <dl className="mt-5 grid gap-4 border-t border-white/10 pt-5 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-slate-400">Official Brand Name</dt>
            <dd className="mt-1 font-semibold text-white">{SEO_SITE_NAME}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Website Category</dt>
            <dd className="mt-1 font-semibold text-white">Online Learning Platform / Practical Skills Education</dd>
          </div>
          <div>
            <dt className="text-slate-400">Founder</dt>
            <dd className="mt-1 font-semibold text-white">
              <a href="#founder" className="text-cyan-300 underline decoration-cyan-400/40 underline-offset-4 hover:text-cyan-200">
                {SEO_FOUNDER_NAME}
              </a>{' '}
              <span className="font-normal text-slate-400">(created at age 11)</span>
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">Short Name</dt>
            <dd className="mt-1 font-semibold text-white">PRATIBHA (प्रतिभा)</dd>
          </div>
          <div>
            <dt className="text-slate-400">Location</dt>
            <dd className="mt-1 font-semibold text-white">{SEO_BRAND_LOCATION_LABEL}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Official Website</dt>
            <dd className="mt-1">
              <a
                href={`${DEFAULT_PRODUCTION_SITE_URL}/`}
                className="font-mono-num text-cyan-300 underline decoration-cyan-400/40 underline-offset-4 hover:text-cyan-200"
              >
                {DEFAULT_PRODUCTION_SITE_URL}/
              </a>
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-slate-400">Official Business Contact</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-slate-200">{OFFICIAL_BUSINESS_NAME}</span>
              <span className="text-slate-600">·</span>
              <a
                href={OFFICIAL_BUSINESS_MAILTO}
                className="inline-flex items-center gap-1 text-cyan-300 underline decoration-cyan-400/40 underline-offset-4 hover:text-cyan-200"
              >
                <Mail className="h-3 w-3" />
                <span>{OFFICIAL_BUSINESS_EMAIL}</span>
              </a>
            </dd>
          </div>
        </dl>
      </section>

      {/* Meet the Founder */}
      <section
        id="founder"
        aria-labelledby="founder-heading"
        className="rounded-2xl border border-violet-400/25 bg-[#0B1024]/95 p-6 sm:p-8"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">
          Meet the Founder
        </p>
        <h2 id="founder-heading" className="mt-1.5 font-display text-xl font-bold text-white">
          {SEO_FOUNDER_NAME}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          {SEO_FOUNDER_DESCRIPTION}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          When {SEO_FOUNDER_NAME} was <strong>11 years old</strong>, he started building{' '}
          {SEO_SITE_NAME} as a structured online learning space where students and beginners could
          move beyond passive tutorials—practicing useful digital skills step by step, exploring
          artificial intelligence responsibly, understanding website development, creating real
          projects, and learning how beginner-friendly earning roadmaps work.
        </p>
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          Note: 11 years old refers to the founder&apos;s age when {SEO_SITE_NAME} was created. For
          privacy and safety, personal details such as date of birth, home address, school, and
          personal phone number are not published.
        </p>
      </section>

      {/* What Learners Explore */}
      <section className="rounded-2xl border border-white/10 bg-[#080C1F]/90 p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-white">What Students &amp; Beginners Learn</h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          {SEO_SITE_NAME} is designed around practical, project-based learning rather than passive
          lecture marathons. Across free starter paths and optional PRATIBHA PRO tracks, learners can:
        </p>
        <ul className="mt-4 grid gap-2.5 text-sm text-slate-300 sm:grid-cols-2">
          <li>· Learn practical digital skills through guided daily missions</li>
          <li>· Explore AI tools responsibly for research, feedback, and building</li>
          <li>· Understand website development and no-code site building fundamentals</li>
          <li>· Build real, reviewable portfolio projects inside Prooffolio</li>
          <li>· Discover beginner-friendly earning opportunities and service models</li>
          <li>· Review personal finance literacy basics (educational only)</li>
        </ul>
      </section>

      {/* Purpose */}
      <section className="rounded-2xl border border-white/10 bg-[#080C1F]/90 p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-white">Our Purpose</h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          Many beginners consume hours of passive tutorials without finishing a single usable
          project. {SEO_SITE_NAME} focuses on structured practice: choosing one clear skill,
          completing practical daily missions, reviewing work against explicit criteria, and
          organizing finished outputs into a portfolio that demonstrates genuine ability.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          The platform is free to start with an optional PRATIBHA PRO subscription for expanded
          learning tracks, masterclasses, and AI project tools. We also offer a pilot program for
          schools and educators looking to run structured digital skill labs.
        </p>
      </section>

      {/* Platform Features */}
      <section aria-labelledby="about-features-heading">
        <h2 id="about-features-heading" className="font-display text-xl font-bold text-white">
          Platform Features
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Core tools available inside {SEO_SITE_NAME}:
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {PLATFORM_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <Link
                key={feature.title}
                to={feature.to}
                className="group flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-[#080C1F]/90 p-5 transition-colors hover:border-cyan-400/40"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <Icon className={`h-5 w-5 shrink-0 ${feature.accent}`} />
                    <h3 className="font-display text-base font-semibold text-white group-hover:text-cyan-200">
                      {feature.title}
                    </h3>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                    {feature.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-300">
                  <span>Explore</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Direct Links to Courses, Roadmaps & Learning Guides */}
      <section className="rounded-2xl border border-white/10 bg-[#080C1F]/90 p-6 sm:p-8">
        <h2 className="font-display text-lg font-bold text-white">
          Explore Courses, Roadmaps &amp; Learning Guides
        </h2>
        <div className="mt-4 grid gap-6 text-xs sm:grid-cols-3">
          <div>
            <p className="font-semibold text-cyan-300">Featured Skill Paths</p>
            <ul className="mt-2.5 space-y-2 text-slate-300">
              {FEATURED_PUBLIC_SEO_LINKS.skills.map((item) => (
                <li key={item.path}>
                  <Link to={item.path} className="hover:text-cyan-200 hover:underline">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-semibold text-cyan-300">Beginner Earning Roadmaps</p>
            <ul className="mt-2.5 space-y-2 text-slate-300">
              {FEATURED_PUBLIC_SEO_LINKS.roadmaps.map((item) => (
                <li key={item.path}>
                  <Link to={item.path} className="hover:text-cyan-200 hover:underline">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-semibold text-cyan-300">Learning Guides &amp; Blog</p>
            <ul className="mt-2.5 space-y-2 text-slate-300">
              {SEEDED_BLOG_ARTICLES.map((article) => (
                <li key={article.slug}>
                  <Link to={`/blog/${article.slug}`} className="hover:text-cyan-200 hover:underline">
                    {article.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Responsible Learning Commitment */}
      <section className="rounded-2xl border border-white/10 bg-[#0B1024] p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" />
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Honest Education &amp; Learner Safety
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {SEO_SITE_NAME} does not claim unverified qualifications, awards, company
              registrations, fabricated reviews, or guaranteed-income promises. Finance literacy
              modules are educational only, and young learners are encouraged to involve a parent or
              guardian before contacting clients or handling payments.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold">
          <Link
            to="/skill-library"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-white hover:brightness-110"
          >
            <span>Browse Skill Library</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            to="/school-pilot"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#050816] px-4 py-2 text-slate-200 hover:border-cyan-400/40"
          >
            <span>School Pilot Program</span>
          </Link>
          <Link
            to="/contact"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#050816] px-4 py-2 text-slate-200 hover:border-cyan-400/40"
          >
            <span>Contact Us</span>
          </Link>
        </div>
      </section>
    </BusinessContactPageLayout>
  );
}
