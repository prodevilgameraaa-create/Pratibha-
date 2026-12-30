import type { SkillEarningRoadmap, VerifiedPlatform } from '../../lib/earningRoadmapRules';
import { CREATIVE_DESIGN_ROADMAPS } from './creativeDesign.ts';
import { DIGITAL_BUSINESS_ROADMAPS } from './digitalBusiness.ts';
import { ENTREPRENEURSHIP_MARKETING_FINANCE_ROADMAPS } from './entrepreneurshipMarketingFinance.ts';
import { TECH_AI_ROADMAPS } from './techAi.ts';
import { WRITING_COMM_ROADMAPS } from './writingComm.ts';
import { VERIFIED_PLATFORMS, getVerifiedPlatformsForIds } from './platforms.ts';
import {
  buildCustomSkillEarningRoadmap,
  type CustomSkillEarningInput,
} from './customBuilder.ts';

export const ALL_BUILTIN_EARNING_ROADMAPS: SkillEarningRoadmap[] = [
  ...CREATIVE_DESIGN_ROADMAPS,
  ...WRITING_COMM_ROADMAPS,
  ...TECH_AI_ROADMAPS,
  ...DIGITAL_BUSINESS_ROADMAPS,
  ...ENTREPRENEURSHIP_MARKETING_FINANCE_ROADMAPS,
];

const ROADMAP_BY_ID = new Map<string, SkillEarningRoadmap>();
for (const r of ALL_BUILTIN_EARNING_ROADMAPS) {
  ROADMAP_BY_ID.set(r.skillId, r);
}

export function getBuiltinEarningRoadmap(skillId: string): SkillEarningRoadmap | null {
  return ROADMAP_BY_ID.get(skillId) || null;
}

export function getOrBuildEarningRoadmap(
  skillId: string,
  customFallback?: CustomSkillEarningInput,
): SkillEarningRoadmap {
  const builtin = getBuiltinEarningRoadmap(skillId);
  if (builtin) return builtin;
  return buildCustomSkillEarningRoadmap(
    customFallback || {
      skillId,
      skillTitle: skillId
        .replace(/^custom-/, '')
        .split('-')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ') || 'Custom Skill',
    },
  );
}

export function getPlatformsForRoadmap(roadmap: SkillEarningRoadmap): VerifiedPlatform[] {
  return getVerifiedPlatformsForIds(roadmap.platformIds);
}

export {
  VERIFIED_PLATFORMS,
  getVerifiedPlatformsForIds,
  buildCustomSkillEarningRoadmap,
  type CustomSkillEarningInput,
};
