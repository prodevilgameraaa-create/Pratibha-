import { DIGITAL_AND_CREATIVE_SKILLS } from './digitalAndCreative.ts';
import { TECH_AND_WRITING_SKILLS } from './techAndWriting.ts';
import { BUSINESS_MARKETING_FINANCE_SKILLS } from './businessMarketingFinance.ts';
import type { SkillLibraryPath } from '../../lib/skillLibraryRules.ts';

export { MARKET_OPPORTUNITY_RADAR, type MarketRadarItem } from './marketRadarData.ts';

export const BUILTIN_SKILL_LIBRARY: SkillLibraryPath[] = [
  ...DIGITAL_AND_CREATIVE_SKILLS,
  ...TECH_AND_WRITING_SKILLS,
  ...BUSINESS_MARKETING_FINANCE_SKILLS,
].sort((a, b) => a.number - b.number);

export function getBuiltinSkillById(skillId: string): SkillLibraryPath | undefined {
  return BUILTIN_SKILL_LIBRARY.find((s) => s.id === skillId);
}
