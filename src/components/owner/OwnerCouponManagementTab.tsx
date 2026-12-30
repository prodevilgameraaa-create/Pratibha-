import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Tag,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  formatInr,
  formatIstDateTime,
  toIstDateKey,
} from '../../lib/pricingAndCouponRules.ts';
import {
  deriveCouponLifecycleKey,
  type CouponFilterStatus,
} from '../../lib/visitorAnalyticsRules.ts';
import {
  createOwnerCoupon,
  deleteOwnerCoupon,
  fetchOwnerCoupons,
  toggleOwnerCoupon,
  updateOwnerCoupon,
  type OwnerCouponInputPayload,
} from '../../services/ownerClient.ts';
import type { CouponRedemptionRecord, CouponWithStats } from '../../types/pratibha.ts';

interface OwnerCouponManagementTabProps {
  ownerToken: string;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

function isoToIstDateInput(iso: string | null): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return toIstDateKey(ms);
}

function getCouponLifecycleStatus(c: CouponWithStats): {
  key: Exclude<CouponFilterStatus, 'all'>;
  label: string;
  className: string;
} {
  const key = deriveCouponLifecycleKey(c, Date.now());
  if (key === 'disabled') {
    return { key, label: 'Disabled', className: 'bg-slate-500/20 text-slate-300' };
  }
  if (key === 'upcoming') {
    return { key, label: 'Upcoming', className: 'bg-amber-500/20 text-amber-200' };
  }
  if (key === 'expired') {
    return { key, label: 'Expired', className: 'bg-rose-500/20 text-rose-200' };
  }
  if (key === 'exhausted') {
    return { key, label: 'Limit Reached', className: 'bg-rose-500/20 text-rose-200' };
  }
  return { key, label: 'Active', className: 'bg-emerald-500/20 text-emerald-200' };
}

const EMPTY_FORM = {
  code: '',
  discountPercent: '15',
  description: '',
  enabled: true,
  monthlyEligible: true,
  annualEligible: true,
  startsAtDate: '',
  endsAtDate: '',
  maxTotalUses: '',
  perUserLimit: '',
};

export function OwnerCouponManagementTab({
  ownerToken,
  onError,
  onNotice,
}: OwnerCouponManagementTabProps) {
  const [coupons, setCoupons] = useState<CouponWithStats[]>([]);
  const [redemptions, setRedemptions] = useState<CouponRedemptionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [couponSearch, setCouponSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CouponFilterStatus>('all');
  const [historySearch, setHistorySearch] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await fetchOwnerCoupons(ownerToken);
      setCoupons(snap.coupons);
      setRedemptions(snap.redemptions);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load coupons.');
    } finally {
      setLoading(false);
    }
  }, [ownerToken, onError]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreateForm = () => {
    setEditingCouponId(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
    onError(null);
  };

  const openEditForm = (coupon: CouponWithStats) => {
    setEditingCouponId(coupon.id);
    setForm({
      code: coupon.code,
      discountPercent: String(coupon.discountPercent),
      description: coupon.description,
      enabled: coupon.enabled,
      monthlyEligible: coupon.eligiblePlans.includes('monthly'),
      annualEligible: coupon.eligiblePlans.includes('annual'),
      startsAtDate: isoToIstDateInput(coupon.startsAt),
      endsAtDate: isoToIstDateInput(coupon.endsAt),
      maxTotalUses: coupon.maxTotalUses ? String(coupon.maxTotalUses) : '',
      perUserLimit: coupon.perUserLimit ? String(coupon.perUserLimit) : '',
    });
    setFormOpen(true);
    onError(null);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    onError(null);
    onNotice(null);

    const eligiblePlans: Array<'monthly' | 'annual'> = [];
    if (form.monthlyEligible) eligiblePlans.push('monthly');
    if (form.annualEligible) eligiblePlans.push('annual');
    if (eligiblePlans.length === 0) {
      onError('Select at least one eligible plan (Monthly PRO or Annual PRO).');
      return;
    }

    const payload: OwnerCouponInputPayload = {
      code: form.code.trim(),
      discountPercent: Number(form.discountPercent),
      description: form.description.trim(),
      enabled: form.enabled,
      eligiblePlans,
      startsAt: form.startsAtDate.trim() || null,
      endsAt: form.endsAtDate.trim() || null,
      maxTotalUses: form.maxTotalUses.trim() ? Number(form.maxTotalUses.trim()) : null,
      perUserLimit: form.perUserLimit.trim() ? Number(form.perUserLimit.trim()) : null,
    };

    setBusy(true);
    try {
      if (editingCouponId) {
        const res = await updateOwnerCoupon(ownerToken, editingCouponId, payload);
        setCoupons(res.coupons);
        setRedemptions(res.redemptions);
        onNotice(`Updated coupon "${res.coupon.code}" (${res.coupon.discountPercent}% off).`);
      } else {
        const res = await createOwnerCoupon(ownerToken, payload);
        setCoupons(res.coupons);
        setRedemptions(res.redemptions);
        onNotice(`Created coupon "${res.coupon.code}" (${res.coupon.discountPercent}% off).`);
      }
      setFormOpen(false);
      setEditingCouponId(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save coupon.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEnabled = async (coupon: CouponWithStats) => {
    onError(null);
    onNotice(null);
    setBusy(true);
    try {
      const res = await toggleOwnerCoupon(ownerToken, coupon.id, !coupon.enabled);
      setCoupons(res.coupons);
      setRedemptions(res.redemptions);
      onNotice(
        `${res.coupon.enabled ? 'Enabled' : 'Disabled'} coupon "${res.coupon.code}".`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update coupon status.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCoupon = async (coupon: CouponWithStats) => {
    onError(null);
    onNotice(null);
    setBusy(true);
    try {
      const res = await deleteOwnerCoupon(ownerToken, coupon.id);
      setCoupons(res.coupons);
      setRedemptions(res.redemptions);
      setConfirmDeleteId(null);
      onNotice(`Deleted coupon "${res.deletedCode}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete coupon.');
      setConfirmDeleteId(null);
    } finally {
      setBusy(false);
    }
  };

  const stats = useMemo(() => {
    const activeCount = coupons.filter((c) => getCouponLifecycleStatus(c).key === 'active').length;
    const totalRedemptions = coupons.reduce((sum, c) => sum + c.totalUses, 0);
    const totalDiscount =
      Math.round(coupons.reduce((sum, c) => sum + c.totalDiscountGivenInr, 0) * 100) / 100;
    return { activeCount, totalRedemptions, totalDiscount };
  }, [coupons]);

  const filteredCoupons = useMemo(() => {
    const q = couponSearch.trim().toLowerCase();
    return coupons.filter((c) => {
      const status = getCouponLifecycleStatus(c).key;
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.eligiblePlans.join(' ').toLowerCase().includes(q)
      );
    });
  }, [coupons, couponSearch, statusFilter]);

  const filteredRedemptions = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return redemptions;
    return redemptions.filter(
      (r) =>
        r.couponCode.toLowerCase().includes(q) ||
        r.subscriberId.toLowerCase().includes(q) ||
        (r.userId ?? '').toLowerCase().includes(q) ||
        r.paymentReference.toLowerCase().includes(q) ||
        r.billingCycle.toLowerCase().includes(q),
    );
  }, [redemptions, historySearch]);

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Coupons</span>
            <Tag className="h-4 w-4 text-violet-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
            {coupons.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">{stats.activeCount} active right now</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Redemptions</span>
            <Check className="h-4 w-4 text-cyan-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-cyan-300 font-mono-num">
            {stats.totalRedemptions}
          </p>
          <p className="mt-1 text-xs text-slate-400">Verified paid uses only</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Discounts Granted</span>
            <Users className="h-4 w-4 text-emerald-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-300 font-mono-num">
            {formatInr(stats.totalDiscount)}
          </p>
          <p className="mt-1 text-xs text-slate-400">Across Monthly &amp; Annual PRO</p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-violet-500/35 bg-[#080C1F] p-5">
          <div>
            <p className="text-xs text-slate-400">Owner Controls &amp; Policy</p>
            <p className="mt-1 text-xs text-slate-300">
              Server-side IST validation. Single coupon per checkout (stacking disabled). PRO unlocks only after verified payment.
            </p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Coupon</span>
            </button>
            <button
              type="button"
              disabled={loading || busy}
              onClick={() => void loadData()}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </section>

      {/* Create / Edit Coupon Form */}
      {formOpen && (
        <section className="rounded-xl border border-cyan-400/40 bg-[#080C1F] p-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-display text-lg font-bold text-white">
              {editingCouponId ? `Edit Coupon: ${form.code}` : 'Create New Coupon'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingCouponId(null);
              }}
              aria-label="Close coupon form"
              className="rounded-lg border border-white/15 p-1.5 text-slate-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmitForm(e)} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="coupon-code-field" className="block text-xs font-medium text-slate-300">
                Coupon Code *
              </label>
              <input
                id="coupon-code-field"
                type="text"
                required
                maxLength={32}
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                placeholder="e.g. LAUNCH25"
                className="mt-1.5 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 font-mono-num text-sm uppercase text-white"
              />
            </div>

            <div>
              <label htmlFor="coupon-discount-field" className="block text-xs font-medium text-slate-300">
                Discount Percentage (1–95%) *
              </label>
              <input
                id="coupon-discount-field"
                type="number"
                required
                min={1}
                max={95}
                step={0.5}
                value={form.discountPercent}
                onChange={(e) => setForm((f) => ({ ...f, discountPercent: e.target.value }))}
                className="mt-1.5 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 font-mono-num text-sm text-white"
              />
            </div>

            <div>
              <label htmlFor="coupon-desc-field" className="block text-xs font-medium text-slate-300">
                Description
              </label>
              <input
                id="coupon-desc-field"
                type="text"
                maxLength={160}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Short campaign note"
                className="mt-1.5 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label htmlFor="coupon-start-field" className="block text-xs font-medium text-slate-300">
                Start Date (IST, optional)
              </label>
              <input
                id="coupon-start-field"
                type="date"
                value={form.startsAtDate}
                onChange={(e) => setForm((f) => ({ ...f, startsAtDate: e.target.value }))}
                className="mt-1.5 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label htmlFor="coupon-end-field" className="block text-xs font-medium text-slate-300">
                End Date (IST, inclusive, optional)
              </label>
              <input
                id="coupon-end-field"
                type="date"
                value={form.endsAtDate}
                onChange={(e) => setForm((f) => ({ ...f, endsAtDate: e.target.value }))}
                className="mt-1.5 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="coupon-max-uses" className="block text-xs font-medium text-slate-300">
                  Max Total Uses
                </label>
                <input
                  id="coupon-max-uses"
                  type="number"
                  min={1}
                  value={form.maxTotalUses}
                  onChange={(e) => setForm((f) => ({ ...f, maxTotalUses: e.target.value }))}
                  placeholder="Unlimited"
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 font-mono-num text-sm text-white"
                />
              </div>
              <div>
                <label htmlFor="coupon-user-limit" className="block text-xs font-medium text-slate-300">
                  Per-User Limit
                </label>
                <input
                  id="coupon-user-limit"
                  type="number"
                  min={1}
                  value={form.perUserLimit}
                  onChange={(e) => setForm((f) => ({ ...f, perUserLimit: e.target.value }))}
                  placeholder="Unlimited"
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 font-mono-num text-sm text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 sm:col-span-2 lg:col-span-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={form.monthlyEligible}
                  onChange={(e) => setForm((f) => ({ ...f, monthlyEligible: e.target.checked }))}
                  className="h-4 w-4 rounded accent-[#7C3AED]"
                />
                <span>Eligible: Monthly PRO (₹299)</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={form.annualEligible}
                  onChange={(e) => setForm((f) => ({ ...f, annualEligible: e.target.checked }))}
                  className="h-4 w-4 rounded accent-[#7C3AED]"
                />
                <span>Eligible: Annual PRO (₹2,499)</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))}
                  className="h-4 w-4 rounded accent-cyan-400"
                />
                <span>Enabled immediately</span>
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 sm:col-span-2 lg:col-span-3">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingCouponId(null);
                }}
                className="min-h-[40px] rounded-lg border border-white/15 px-4 py-2 text-xs text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[40px] rounded-lg bg-[#7C3AED] px-5 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
              >
                {busy ? 'Saving...' : editingCouponId ? 'Save Changes' : 'Create Coupon'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Coupons Table with Search & Status Filters */}
      <section className="rounded-xl border border-white/10 bg-[#080C1F] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Coupon Catalog</h2>
            <p className="mt-1 text-xs text-slate-400">
              Manage percentages, IST start/end dates, eligible plans, caps, and remaining redemptions.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              data-testid="coupon-catalog-search"
              value={couponSearch}
              onChange={(e) => setCouponSearch(e.target.value)}
              placeholder="Search code or description..."
              className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] py-1.5 pr-3 pl-9 text-xs text-white placeholder:text-slate-500"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {([
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'expired', label: 'Expired' },
            { id: 'disabled', label: 'Disabled' },
            { id: 'exhausted', label: 'Limit Reached' },
          ] as Array<{ id: CouponFilterStatus; label: string }>).map((f) => (
            <button
              key={f.id}
              type="button"
              data-testid={`coupon-filter-${f.id}`}
              onClick={() => setStatusFilter(f.id)}
              className={`min-h-[32px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                statusFilter === f.id
                  ? 'bg-[#7C3AED] text-white'
                  : 'border border-white/10 bg-[#050816] text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="py-8 text-center text-xs text-slate-400">Loading coupons...</p>
        ) : filteredCoupons.length === 0 ? (
          <p className="mt-5 rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
            No coupons match the current search or status filter.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="border-b border-white/10 bg-[#050816] text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Code</th>
                  <th className="px-4 py-3 font-medium">Discount</th>
                  <th className="px-4 py-3 font-medium">Eligible Plans</th>
                  <th className="px-4 py-3 font-medium">IST Validity Window</th>
                  <th className="px-4 py-3 font-medium">Redeemed / Limit / Left</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredCoupons.map((c) => {
                  const lifecycle = getCouponLifecycleStatus(c);
                  const remainingText =
                    c.remainingUses !== null ? `${c.remainingUses} left` : 'Unlimited';
                  return (
                    <tr key={c.id} className="text-slate-200">
                      <td className="px-4 py-3">
                        <div className="font-mono-num font-bold text-cyan-300">{c.code}</div>
                        {c.description && (
                          <div className="mt-0.5 max-w-[190px] truncate text-[11px] text-slate-400">
                            {c.description}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono-num font-semibold text-white">
                        {c.discountPercent}%
                      </td>
                      <td className="px-4 py-3 capitalize">
                        {c.eligiblePlans.join(', ')}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-300">
                        <div>Start: {c.startsAt ? formatIstDateTime(c.startsAt) : 'Anytime'}</div>
                        <div>End: {c.endsAt ? formatIstDateTime(c.endsAt) : 'No expiry'}</div>
                      </td>
                      <td className="px-4 py-3 font-mono-num text-[11px]">
                        <div>
                          <span className="font-semibold text-white">{c.totalUses}</span> /{' '}
                          {c.maxTotalUses ?? '∞'} ·{' '}
                          <span className={c.remainingUses === 0 ? 'text-rose-300' : 'text-emerald-300'}>
                            {remainingText}
                          </span>
                        </div>
                        <div className="text-slate-400">
                          {c.uniqueCustomers} user{c.uniqueCustomers === 1 ? '' : 's'} · cap{' '}
                          {c.perUserLimit ?? '∞'}/user
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${lifecycle.className}`}
                        >
                          {lifecycle.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openEditForm(c)}
                            aria-label={`Edit coupon ${c.code}`}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-white/15 px-2 py-1 text-[11px] text-slate-200 hover:border-cyan-400/50"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleEnabled(c)}
                            aria-label={`${c.enabled ? 'Disable' : 'Enable'} coupon ${c.code}`}
                            className={`inline-flex min-h-[30px] items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
                              c.enabled
                                ? 'border-amber-400/35 text-amber-200 hover:bg-amber-500/10'
                                : 'border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/10'
                            }`}
                          >
                            {c.enabled ? (
                              <>
                                <ToggleRight className="h-3.5 w-3.5" />
                                <span>Disable</span>
                              </>
                            ) : (
                              <>
                                <ToggleLeft className="h-3.5 w-3.5" />
                                <span>Enable</span>
                              </>
                            )}
                          </button>

                          {confirmDeleteId === c.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busy}
                                data-testid={`confirm-delete-${c.code}`}
                                onClick={() => void handleDeleteCoupon(c)}
                                className="inline-flex min-h-[30px] items-center rounded-md bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-500"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex min-h-[30px] items-center rounded-md border border-white/15 px-2 py-1 text-[11px] text-slate-300"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              data-testid={`delete-coupon-${c.code}`}
                              onClick={() => setConfirmDeleteId(c.id)}
                              aria-label={`Delete coupon ${c.code}`}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-rose-400/35 px-2 py-1 text-[11px] text-rose-200 hover:bg-rose-500/15"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Per-Coupon Redemption Analytics Breakdown */}
      <section className="rounded-xl border border-white/10 bg-[#080C1F] p-6">
        <div className="border-b border-white/10 pb-4">
          <h2 className="font-display text-xl font-bold text-white">Coupon Redemption Analytics</h2>
          <p className="mt-1 text-xs text-slate-400">
            Unique users, plan split (Monthly vs Annual PRO), discounts granted, and latest redemption per code.
          </p>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-white/10 bg-[#050816] text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Coupon Code</th>
                <th className="px-4 py-3 text-right font-medium">Total Redemptions</th>
                <th className="px-4 py-3 text-right font-medium">Unique Users</th>
                <th className="px-4 py-3 text-right font-medium">Monthly PRO</th>
                <th className="px-4 py-3 text-right font-medium">Annual PRO</th>
                <th className="px-4 py-3 text-right font-medium">Discount Granted</th>
                <th className="px-4 py-3 font-medium">Last Redeemed (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-slate-200">
              {coupons.map((c) => (
                <tr key={`analytics-${c.id}`}>
                  <td className="px-4 py-3 font-mono-num font-semibold text-cyan-300">{c.code}</td>
                  <td className="px-4 py-3 text-right font-mono-num font-semibold text-white">{c.totalUses}</td>
                  <td className="px-4 py-3 text-right font-mono-num">{c.uniqueCustomers}</td>
                  <td className="px-4 py-3 text-right font-mono-num text-violet-300">{c.monthlyUses}</td>
                  <td className="px-4 py-3 text-right font-mono-num text-cyan-300">{c.annualUses}</td>
                  <td className="px-4 py-3 text-right font-mono-num text-emerald-300">
                    {formatInr(c.totalDiscountGivenInr, { alwaysShowPaise: true })}
                  </td>
                  <td className="px-4 py-3 font-mono-num text-[11px] text-slate-400">
                    {c.lastRedeemedAt ? formatIstDateTime(c.lastRedeemedAt) : 'Not redeemed yet'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Redemption History Table */}
      <section className="rounded-xl border border-white/10 bg-[#080C1F] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Redemption History</h2>
            <p className="mt-1 text-xs text-slate-400">
              Recorded strictly after verified payment capture or approved UPI UTR.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search code, reference, plan..."
              className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] py-1.5 pr-3 pl-9 text-xs text-white placeholder:text-slate-500"
            />
          </div>
        </div>

        {filteredRedemptions.length === 0 ? (
          <p className="mt-5 rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
            No coupon redemptions recorded yet.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-white/10 bg-[#050816] text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Redeemed (IST)</th>
                  <th className="px-4 py-3 font-medium">Coupon</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Plan</th>
                  <th className="px-4 py-3 font-medium">Original</th>
                  <th className="px-4 py-3 font-medium">Discount</th>
                  <th className="px-4 py-3 font-medium">Final Paid</th>
                  <th className="px-4 py-3 font-medium">Payment Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredRedemptions.map((r) => (
                  <tr key={r.id} className="text-slate-200">
                    <td className="px-4 py-3 font-mono-num text-[11px] text-slate-400">
                      {formatIstDateTime(r.redeemedAt)}
                    </td>
                    <td className="px-4 py-3 font-mono-num font-semibold text-cyan-300">
                      {r.couponCode}
                    </td>
                    <td className="px-4 py-3 font-mono-num text-[11px] text-slate-300">
                      {r.userId || r.subscriberId}
                    </td>
                    <td className="px-4 py-3 capitalize">{r.billingCycle}</td>
                    <td className="px-4 py-3 font-mono-num">
                      {formatInr(r.originalAmountInr, { alwaysShowPaise: true })}
                    </td>
                    <td className="px-4 py-3 font-mono-num text-emerald-300">
                      -{formatInr(r.discountAmountInr, { alwaysShowPaise: true })} ({r.discountPercent}%)
                    </td>
                    <td className="px-4 py-3 font-mono-num font-semibold text-white">
                      {formatInr(r.finalAmountInr, { alwaysShowPaise: true })}
                    </td>
                    <td className="px-4 py-3 font-mono-num text-[11px] text-slate-400">
                      {r.paymentReference}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
