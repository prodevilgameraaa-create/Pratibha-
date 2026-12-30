import React, { useMemo, useState } from 'react';
import { Calculator, Info } from 'lucide-react';
import { computeSmartPricingEstimate } from '../../lib/earningRules.ts';
import type { PricingEstimateInput } from '../../types/pratibha.ts';
import { Glass3DCard } from '../ui/Glass3DCard.tsx';

export function PricingCalculatorTab() {
  const [hoursRequired, setHoursRequired] = useState<number>(6);
  const [complexity, setComplexity] = useState<PricingEstimateInput['complexity']>('standard');
  const [toolsCostInr, setToolsCostInr] = useState<number>(0);
  const [extraExpensesInr, setExtraExpensesInr] = useState<number>(100);
  const [revisionsIncluded, setRevisionsIncluded] = useState<number>(2);
  const [experienceLevel, setExperienceLevel] =
    useState<PricingEstimateInput['experienceLevel']>('beginner');

  const estimate = useMemo(
    () =>
      computeSmartPricingEstimate({
        hoursRequired,
        complexity,
        toolsCostInr,
        extraExpensesInr,
        revisionsIncluded,
        experienceLevel,
      }),
    [hoursRequired, complexity, toolsCostInr, extraExpensesInr, revisionsIncluded, experienceLevel],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Glass3DCard accent="violet" interactiveTilt={false} className="p-6 lg:col-span-6">
        <div className="flex items-center gap-2">
          <Calculator className="h-5 w-5 text-cyan-400" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Smart Pricing &amp; Profit Calculator
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Estimate your true time cost, direct expenses, and fair price range before quoting a project.
        </p>

        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pc-hours" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Estimated Hours
              </label>
              <input
                id="pc-hours"
                type="number"
                min={0.5}
                max={400}
                step={0.5}
                value={hoursRequired}
                onChange={(e) => setHoursRequired(Number(e.target.value) || 1)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-num text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="pc-rev" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Revision Rounds Included
              </label>
              <input
                id="pc-rev"
                type="number"
                min={0}
                max={20}
                value={revisionsIncluded}
                onChange={(e) => setRevisionsIncluded(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-num text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pc-comp" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Scope Complexity
              </label>
              <select
                id="pc-comp"
                value={complexity}
                onChange={(e) => setComplexity(e.target.value as PricingEstimateInput['complexity'])}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              >
                <option value="basic">Basic (1.0x)</option>
                <option value="standard">Standard (1.35x)</option>
                <option value="advanced">Advanced (1.75x)</option>
              </select>
            </div>

            <div>
              <label htmlFor="pc-exp" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Skill Experience Level
              </label>
              <select
                id="pc-exp"
                value={experienceLevel}
                onChange={(e) =>
                  setExperienceLevel(e.target.value as PricingEstimateInput['experienceLevel'])
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              >
                <option value="beginner">Beginner (₹220/hr base)</option>
                <option value="intermediate">Intermediate (₹420/hr base)</option>
                <option value="experienced">Experienced (₹750/hr base)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pc-tools" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Tools / Assets Cost (₹)
              </label>
              <input
                id="pc-tools"
                type="number"
                min={0}
                value={toolsCostInr}
                onChange={(e) => setToolsCostInr(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-num text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="pc-extra" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Internet / Misc Expense (₹)
              </label>
              <input
                id="pc-extra"
                type="number"
                min={0}
                value={extraExpensesInr}
                onChange={(e) => setExtraExpensesInr(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-num text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
          </div>
        </div>
      </Glass3DCard>

      <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6 lg:col-span-6">
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Calculated Estimate Breakdown
        </h3>

        <div className="mt-4 rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-violet-600/15 to-cyan-500/10 p-5">
          <p className="text-xs font-medium text-slate-600 dark:text-cyan-200">
            Suggested Project Price Range
          </p>
          <p
            data-testid="pricing-suggested-range"
            className="mt-1 font-mono-num text-3xl font-extrabold text-slate-900 dark:text-white"
          >
            ₹{estimate.suggestedLowInr.toLocaleString('en-IN')} – ₹
            {estimate.suggestedHighInr.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 font-mono-num text-xs text-slate-600 dark:text-slate-300">
            Minimum break-even floor: ₹{estimate.minimumBreakEvenInr.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#050816]">
            <p className="text-slate-500 dark:text-slate-400">Time &amp; Complexity Value</p>
            <p className="mt-1 font-mono-num text-base font-bold text-slate-900 dark:text-white">
              ₹{estimate.laborValueInr.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#050816]">
            <p className="text-slate-500 dark:text-slate-400">Revision Buffer</p>
            <p className="mt-1 font-mono-num text-base font-bold text-slate-900 dark:text-white">
              ₹{estimate.revisionBufferInr.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#050816]">
            <p className="text-slate-500 dark:text-slate-400">Direct Expenses</p>
            <p className="mt-1 font-mono-num text-base font-bold text-rose-600 dark:text-rose-300">
              ₹{estimate.estimatedExpensesInr.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#050816]">
            <p className="text-slate-500 dark:text-slate-400">Est. Profit Before Tax (Mid)</p>
            <p className="mt-1 font-mono-num text-base font-bold text-emerald-600 dark:text-emerald-300">
              ₹{estimate.estimatedNetProfitBeforeTaxInr.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 dark:border-white/10 dark:bg-[#050816] dark:text-slate-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
          <p>{estimate.disclaimer}</p>
        </div>
      </Glass3DCard>
    </div>
  );
}
