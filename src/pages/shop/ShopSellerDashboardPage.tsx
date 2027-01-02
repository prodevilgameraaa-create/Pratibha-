import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  Edit3,
  MessageSquare,
  Package,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { ShopShell } from '../../components/shop/ShopShell.tsx';
import { useAuth } from '../../hooks/useAuth.tsx';
import {
  DELIVERY_STATUS_LABELS,
  DIRECT_PAYMENT_POLICY_NOTICE,
  FILE_SCAN_LABELS,
} from '../../lib/directMarketplaceRules.ts';
import {
  AVAILABILITY_LABELS,
  PRODUCT_TYPE_LABELS,
  REVIEW_STATUS_LABELS,
  formatMarketplacePrice,
} from '../../lib/marketplaceRules.ts';
import {
  createSellerListingClient,
  deleteSellerListingClient,
  fetchSellerDashboard,
  fetchShopCategories,
  markAllShopNotificationsRead,
  replySellerEnquiryClient,
  saveSellerProfile,
  updateSellerListingClient,
  uploadMarketplacePreviewImage,
} from '../../services/marketplaceClient.ts';
import type {
  MarketplaceAgeGroup,
  MarketplaceAvailability,
  MarketplaceCategory,
  MarketplaceListingSeller,
  MarketplaceProductType,
  SellerDashboardPayload,
} from '../../types/marketplace.ts';

type SellerTab = 'listings' | 'conversations' | 'deliveries' | 'enquiries' | 'notifications' | 'profile';

export default function ShopSellerDashboardPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<SellerTab>('listings');
  const [data, setData] = useState<SellerDashboardPayload | null>(null);
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Profile form state
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [portfolioTitle, setPortfolioTitle] = useState('');
  const [portfolioDesc, setPortfolioDesc] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [ageGroup, setAgeGroup] = useState<MarketplaceAgeGroup>('18_plus');
  const [guardianName, setGuardianName] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [guardianConsentConfirmed, setGuardianConsentConfirmed] = useState(false);

  // Listing editor state
  const [showListingForm, setShowListingForm] = useState(false);
  const [editingListingId, setEditingListingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceInr, setPriceInr] = useState('499');
  const [categoryId, setCategoryId] = useState('');
  const [productType, setProductType] = useState<MarketplaceProductType>('digital_download');
  const [availabilityStatus, setAvailabilityStatus] =
    useState<MarketplaceAvailability>('available');
  const [deliverableSummary, setDeliverableSummary] = useState('');
  const [previewImages, setPreviewImages] = useState<string[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Enquiry reply state
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const loadDashboard = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [dash, cats] = await Promise.all([fetchSellerDashboard(), fetchShopCategories()]);
      setData(dash);
      setCategories(cats);
      if (cats.length > 0) {
        setCategoryId((prev) => prev || cats[0].id);
      }
      if (dash.profile) {
        setHandle(dash.profile.handle);
        setDisplayName(dash.profile.displayName);
        setBio(dash.profile.bio);
        setAvatarUrl(dash.profile.avatarUrl || '');
        setSkillsText(dash.profile.skills.join(', '));
        const firstProj = dash.profile.portfolioProjects[0];
        setPortfolioTitle(firstProj?.title || '');
        setPortfolioDesc(firstProj?.description || '');
        setPortfolioUrl(firstProj?.url || '');
        setAgeGroup(dash.profile.ageGroup);
        setGuardianName(dash.profile.guardianName || '');
        setGuardianEmail(dash.profile.guardianEmail || '');
        setGuardianConsentConfirmed(dash.profile.guardianConsentConfirmed);
      } else {
        setDisplayName(user.displayName || '');
        setTab('profile');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Seller Dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    try {
      const url = await uploadMarketplacePreviewImage(file, 'profile-image');
      setAvatarUrl(url);
      setNotice('Avatar image uploaded. Save your profile to apply it.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload avatar.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handlePreviewUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    try {
      const url = await uploadMarketplacePreviewImage(file, 'marketplace-preview');
      setPreviewImages((prev) => [...prev.slice(0, 5), url]);
      setNotice('Preview image uploaded successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload preview image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const portfolioProjects = portfolioTitle.trim()
        ? [
            {
              title: portfolioTitle.trim(),
              description: portfolioDesc.trim(),
              url: portfolioUrl.trim() || undefined,
            },
          ]
        : [];
      await saveSellerProfile({
        handle,
        displayName,
        bio,
        avatarUrl,
        skills: skillsText,
        portfolioProjects,
        ageGroup,
        guardianName,
        guardianEmail,
        guardianConsentConfirmed,
      });
      setNotice('Creator profile saved.');
      await loadDashboard();
      setTab('listings');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save creator profile.');
    } finally {
      setBusy(false);
    }
  };

  const openNewListing = () => {
    setEditingListingId(null);
    setTitle('');
    setDescription('');
    setPriceInr('499');
    setCategoryId(categories[0]?.id || '');
    setProductType('digital_download');
    setAvailabilityStatus('available');
    setDeliverableSummary('');
    setPreviewImages([]);
    setShowListingForm(true);
  };

  const openEditListing = (l: MarketplaceListingSeller) => {
    setEditingListingId(l.id);
    setTitle(l.title);
    setDescription(l.description);
    setPriceInr(String(l.priceInr));
    setCategoryId(l.categoryId);
    setProductType(l.productType);
    setAvailabilityStatus(l.availabilityStatus);
    setDeliverableSummary(l.deliverableSummary);
    setPreviewImages(l.previewImages);
    setShowListingForm(true);
  };

  const handleSaveListing = async (submitForReview: boolean) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    const payload = {
      title,
      description,
      priceInr: Number(priceInr),
      categoryId,
      productType,
      availabilityStatus,
      deliverableSummary,
      previewImages,
      submitForReview,
    };
    try {
      if (editingListingId) {
        const res = await updateSellerListingClient(editingListingId, payload);
        setNotice(
          res.reSubmittedForReview
            ? 'Listing updated and sent back to the review queue before public display.'
            : 'Listing updated.',
        );
      } else {
        await createSellerListingClient(payload);
        setNotice(
          submitForReview
            ? 'Listing submitted for platform review. It becomes public after approval.'
            : 'Listing saved as draft.',
        );
      }
      setShowListingForm(false);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save listing.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteListing = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      await deleteSellerListingClient(id);
      setNotice('Listing deleted.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete listing.');
    } finally {
      setBusy(false);
    }
  };

  const handleReplyEnquiry = async (enquiryId: string) => {
    const text = (replyDrafts[enquiryId] || '').trim();
    if (text.length < 3) return;
    setBusy(true);
    setError(null);
    try {
      await replySellerEnquiryClient(enquiryId, text);
      setReplyDrafts((prev) => ({ ...prev, [enquiryId]: '' }));
      setNotice('Reply sent to buyer.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkNotificationsRead = async () => {
    try {
      await markAllShopNotificationsRead();
      setNotice('All notifications marked as read.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark notifications read.');
    }
  };

  return (
    <ShopShell>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-xs font-medium text-cyan-300">PRATIBHA Shop · Seller Studio</p>
            <h1 className="mt-1.5 font-display text-3xl font-bold text-white">Seller Dashboard</h1>
            <p className="mt-1.5 text-sm text-slate-400">
              Manage listings, respond to buyers in private messages, and deliver final work via{' '}
              <code className="text-cyan-300">/final</code>.
            </p>
          </div>
          {data?.profile && (
            <div className="flex flex-wrap gap-2.5">
              <Link
                to={`/shop/creator/${data.profile.handle}`}
                className="inline-flex min-h-[40px] items-center rounded-xl border border-white/15 px-4 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-white"
              >
                View Public Profile
              </Link>
              <button
                type="button"
                onClick={() => {
                  setTab('listings');
                  openNewListing();
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 text-xs font-semibold text-white hover:brightness-110"
              >
                <Plus className="h-4 w-4" />
                <span>New Listing</span>
              </button>
            </div>
          )}
        </div>

        {!user ? (
          <div className="mt-10 rounded-2xl border border-white/10 bg-[#0b1024] p-10 text-center">
            <Store className="mx-auto h-10 w-10 text-cyan-300" />
            <h2 className="mt-3 font-display text-xl font-bold text-white">
              Sign in to become a seller
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
              Create or sign into your PRATIBHA account to set up a creator profile, upload previews,
              and submit original work for marketplace review.
            </p>
            <Link
              to="/account"
              className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 text-sm font-semibold text-white hover:brightness-110"
            >
              Sign In / Create Account
            </Link>
          </div>
        ) : loading ? (
          <div className="mt-8 h-60 animate-pulse rounded-2xl border border-white/10 bg-[#0b1024]" />
        ) : (
          <>
            {/* Direct Marketplace Stats (no fabricated revenue/order totals) */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-5">
                <p className="text-xs text-slate-400">Published Listings</p>
                <p className="mt-1.5 font-mono-num text-2xl font-bold text-white">
                  {data?.stats.approvedListings ?? 0}
                </p>
                <p className="mt-1 font-mono-num text-xs text-slate-500">
                  {data?.stats.pendingReviewListings ?? 0} pending review
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-5">
                <p className="text-xs text-slate-400">Active Conversations</p>
                <p className="mt-1.5 font-mono-num text-2xl font-bold text-white">
                  {data?.stats.activeConversations ?? 0}
                </p>
                <p className="mt-1 font-mono-num text-xs text-cyan-300">
                  {data?.stats.unreadMessages ?? 0} unread messages
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-5">
                <p className="text-xs text-slate-400">Pending Deliveries</p>
                <p className="mt-1.5 font-mono-num text-2xl font-bold text-white">
                  {data?.stats.pendingDeliveries ?? 0}
                </p>
                <p className="mt-1 font-mono-num text-xs text-amber-300">
                  {data?.stats.revisionRequests ?? 0} revision requests
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-5">
                <p className="text-xs text-slate-400">Completed Deliveries</p>
                <p className="mt-1.5 font-mono-num text-2xl font-bold text-emerald-300">
                  {data?.stats.completedDeliveries ?? 0}
                </p>
                <p className="mt-1 text-xs text-slate-500">Accepted by buyers</p>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-cyan-400/25 bg-[#0b1024] p-3.5 text-[11px] leading-relaxed text-slate-300">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
              <span>{data?.policy.notice || DIRECT_PAYMENT_POLICY_NOTICE}</span>
            </div>

            {data?.profile?.ageGroup === 'under_18_with_guardian' &&
              !data.profile.guardianVerified && (
                <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs text-amber-100">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    Guardian verification is pending. Young creator safeguards automatically
                    restrict sharing personal phone numbers, email addresses, UPI IDs, and external
                    chat links in private messages.
                  </span>
                </div>
              )}

            {/* Tabs */}
            <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
              {[
                { id: 'listings' as SellerTab, label: 'Listings', icon: Package },
                {
                  id: 'conversations' as SellerTab,
                  label: `Messages (${data?.stats.unreadMessages ?? 0})`,
                  icon: MessageSquare,
                },
                {
                  id: 'deliveries' as SellerTab,
                  label: `Deliveries (${data?.deliveries.length ?? 0})`,
                  icon: Upload,
                },
                {
                  id: 'enquiries' as SellerTab,
                  label: `Enquiries (${data?.stats.openEnquiries ?? 0})`,
                  icon: Store,
                },
                {
                  id: 'notifications' as SellerTab,
                  label: `Alerts (${(data?.notifications ?? []).filter((n) => !n.isRead).length})`,
                  icon: Bell,
                },
                { id: 'profile' as SellerTab, label: 'Creator Profile', icon: UserCheck },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                      tab === t.id
                        ? 'bg-violet-600 text-white'
                        : 'bg-[#0b1024] text-slate-300 hover:bg-[#111833] hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {notice && (
              <div
                role="status"
                className="mt-5 rounded-xl border border-cyan-400/35 bg-cyan-500/10 p-3.5 text-xs text-cyan-100"
              >
                {notice}
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200"
              >
                {error}
              </div>
            )}

            {/* Profile Tab */}
            {tab === 'profile' && (
              <form
                onSubmit={(e) => void handleSaveProfile(e)}
                className="mt-6 space-y-5 rounded-2xl border border-white/10 bg-[#0b1024] p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-white">Creator Profile</h2>
                  {data?.profile?.isVerified && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300">
                      <BadgeCheck className="h-4 w-4" />
                      Owner Verified
                    </span>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs text-slate-300">
                    Display Name *
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#050816] px-3 text-sm text-white"
                    />
                  </label>
                  <label className="block text-xs text-slate-300">
                    Public Handle * (lowercase, 3–32 chars)
                    <input
                      type="text"
                      required
                      value={handle}
                      onChange={(e) => setHandle(e.target.value.toLowerCase())}
                      placeholder="e.g. aarav_designs"
                      className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#050816] px-3 text-sm text-white"
                    />
                  </label>
                </div>

                <label className="block text-xs text-slate-300">
                  Short Biography
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Share what you create and how buyers can work with you..."
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#050816] px-3 py-2.5 text-sm text-white"
                  />
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs text-slate-300">
                    Skills (comma-separated)
                    <input
                      type="text"
                      value={skillsText}
                      onChange={(e) => setSkillsText(e.target.value)}
                      placeholder="Canva, Web Design, Video Editing"
                      className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#050816] px-3 text-sm text-white"
                    />
                  </label>

                  <div className="text-xs text-slate-300">
                    <span>Profile Picture (optional)</span>
                    <div className="mt-1.5 flex items-center gap-3">
                      <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-[#050816] px-4 text-xs font-medium text-slate-200 hover:border-cyan-400/50">
                        <Upload className="h-4 w-4" />
                        <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={(e) => void handleAvatarUpload(e)}
                          className="hidden"
                        />
                      </label>
                      {avatarUrl && (
                        <img
                          src={avatarUrl}
                          alt="Avatar preview"
                          referrerPolicy="no-referrer"
                          className="h-10 w-10 rounded-full object-cover"
                        />
                      )}
                    </div>
                  </div>
                </div>

                <div className="border-t border-white/10 pt-5">
                  <p className="text-xs font-semibold text-white">Featured Portfolio Project</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <input
                      type="text"
                      value={portfolioTitle}
                      onChange={(e) => setPortfolioTitle(e.target.value)}
                      placeholder="Project title"
                      className="min-h-[40px] rounded-xl border border-white/15 bg-[#050816] px-3 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={portfolioDesc}
                      onChange={(e) => setPortfolioDesc(e.target.value)}
                      placeholder="Short outcome summary"
                      className="min-h-[40px] rounded-xl border border-white/15 bg-[#050816] px-3 text-xs text-white"
                    />
                    <input
                      type="url"
                      value={portfolioUrl}
                      onChange={(e) => setPortfolioUrl(e.target.value)}
                      placeholder="https://..."
                      className="min-h-[40px] rounded-xl border border-white/15 bg-[#050816] px-3 text-xs text-white"
                    />
                  </div>
                </div>

                {/* Age & Guardian Safeguards */}
                <div className="rounded-xl border border-amber-400/25 bg-[#050816] p-4 space-y-3">
                  <p className="text-xs font-semibold text-amber-200">
                    Age &amp; Guardian Safety Declaration
                  </p>
                  <div className="flex flex-wrap gap-4 text-xs text-slate-200">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="ageGroup"
                        checked={ageGroup === '18_plus'}
                        onChange={() => setAgeGroup('18_plus')}
                      />
                      <span>I am 18 years or older</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="ageGroup"
                        checked={ageGroup === 'under_18_with_guardian'}
                        onChange={() => setAgeGroup('under_18_with_guardian')}
                      />
                      <span>I am under 18 (parent / legal guardian required)</span>
                    </label>
                  </div>

                  {ageGroup === 'under_18_with_guardian' && (
                    <div className="space-y-3 pt-2">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          required
                          value={guardianName}
                          onChange={(e) => setGuardianName(e.target.value)}
                          placeholder="Parent / Guardian Full Name"
                          className="min-h-[40px] rounded-xl border border-white/15 bg-[#0b1024] px-3 text-xs text-white"
                        />
                        <input
                          type="email"
                          required
                          value={guardianEmail}
                          onChange={(e) => setGuardianEmail(e.target.value)}
                          placeholder="Parent / Guardian Email"
                          className="min-h-[40px] rounded-xl border border-white/15 bg-[#0b1024] px-3 text-xs text-white"
                        />
                      </div>
                      <label className="flex items-start gap-2 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={guardianConsentConfirmed}
                          onChange={(e) => setGuardianConsentConfirmed(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span>
                          I confirm my parent or legal guardian is aware of and consents to my
                          marketplace participation. Personal contact sharing in chats is restricted
                          for safety.
                        </span>
                      </label>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-[44px] items-center rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
                >
                  {busy ? 'Saving...' : 'Save Creator Profile'}
                </button>
              </form>
            )}

            {/* Listings Tab */}
            {tab === 'listings' && (
              <div className="mt-6 space-y-6">
                {!data?.profile && (
                  <div className="rounded-2xl border border-cyan-400/25 bg-[#0b1024] p-6 text-sm text-slate-300">
                    Complete your Creator Profile first before submitting listings.
                  </div>
                )}

                {showListingForm && (
                  <div className="rounded-2xl border border-violet-500/35 bg-[#0b1024] p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-xl font-bold text-white">
                        {editingListingId ? 'Edit Listing' : 'Create New Listing'}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setShowListingForm(false)}
                        className="text-xs text-slate-400 hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block text-xs text-slate-300">
                        Title *
                        <input
                          type="text"
                          required
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="e.g. Modern Portfolio Website Template"
                          className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#050816] px-3 text-sm text-white"
                        />
                      </label>

                      <label className="block text-xs text-slate-300">
                        Price (INR) * (whole rupees, 0 for free/enquiry)
                        <input
                          type="number"
                          min={0}
                          max={500000}
                          value={priceInr}
                          onChange={(e) => setPriceInr(e.target.value)}
                          className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#050816] px-3 text-sm text-white font-mono-num"
                        />
                      </label>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <label className="block text-xs text-slate-300">
                        Category *
                        <select
                          value={categoryId}
                          onChange={(e) => setCategoryId(e.target.value)}
                          className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#050816] px-3 text-xs text-white"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-xs text-slate-300">
                        Product Type
                        <select
                          value={productType}
                          onChange={(e) => setProductType(e.target.value as MarketplaceProductType)}
                          className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#050816] px-3 text-xs text-white"
                        >
                          {Object.entries(PRODUCT_TYPE_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-xs text-slate-300">
                        Availability
                        <select
                          value={availabilityStatus}
                          onChange={(e) =>
                            setAvailabilityStatus(e.target.value as MarketplaceAvailability)
                          }
                          className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#050816] px-3 text-xs text-white"
                        >
                          {Object.entries(AVAILABILITY_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <label className="block text-xs text-slate-300">
                      Full Description *
                      <textarea
                        rows={4}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Explain what you built, who it helps, and what makes it useful..."
                        className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#050816] px-3 py-2.5 text-sm text-white"
                      />
                    </label>

                    <label className="block text-xs text-slate-300">
                      What is included (deliverables)
                      <input
                        type="text"
                        value={deliverableSummary}
                        onChange={(e) => setDeliverableSummary(e.target.value)}
                        placeholder="e.g. Figma source file, exported PNGs, setup guide PDF"
                        className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#050816] px-3 text-sm text-white"
                      />
                    </label>

                    <div>
                      <p className="text-xs text-slate-300">Preview Images (up to 6, PNG/JPG/WebP/GIF, max 5 MB)</p>
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-[#050816] px-4 text-xs font-medium text-slate-200 hover:border-cyan-400/50">
                          <Upload className="h-4 w-4" />
                          <span>{uploadingImage ? 'Uploading...' : 'Upload Preview'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            onChange={(e) => void handlePreviewUpload(e)}
                            className="hidden"
                          />
                        </label>
                        {previewImages.map((url, idx) => (
                          <div key={url} className="relative h-14 w-20 overflow-hidden rounded-lg border border-white/15">
                            <img
                              src={url}
                              alt={`Preview ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewImages((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label="Remove preview image"
                              className="absolute top-0.5 right-0.5 rounded bg-black/75 px-1 text-[10px] text-white"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 pt-2">
                      <button
                        type="button"
                        disabled={busy || uploadingImage}
                        onClick={() => void handleSaveListing(true)}
                        className="min-h-[42px] rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
                      >
                        {busy ? 'Saving...' : 'Submit for Review'}
                      </button>
                      <button
                        type="button"
                        disabled={busy || uploadingImage}
                        onClick={() => void handleSaveListing(false)}
                        className="min-h-[42px] rounded-xl border border-white/15 px-5 text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-60"
                      >
                        Save Draft
                      </button>
                    </div>
                  </div>
                )}

                {data && data.listings.length > 0 ? (
                  <div className="space-y-3">
                    {data.listings.map((l) => (
                      <div
                        key={l.id}
                        className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0b1024] p-5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-cyan-300">
                            {REVIEW_STATUS_LABELS[l.reviewStatus]}
                            <span aria-hidden="true" className="mx-1.5 text-slate-600">
                              ·
                            </span>
                            {l.categoryName}
                            <span aria-hidden="true" className="mx-1.5 text-slate-600">
                              ·
                            </span>
                            <span className="font-mono-num">
                              {formatMarketplacePrice(l.priceInr)}
                            </span>
                          </p>
                          <h3 className="mt-1 truncate font-display text-base font-semibold text-white">
                            {l.title}
                          </h3>
                          {l.reviewNote && (
                            <p className="mt-1 text-xs text-amber-200">
                              Review note: {l.reviewNote}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Link
                            to={`/shop/product/${l.slug}`}
                            className="inline-flex min-h-[36px] items-center rounded-lg border border-white/15 px-3 text-xs text-slate-200 hover:bg-white/10"
                          >
                            Preview
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditListing(l)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/15 px-3 text-xs text-slate-200 hover:bg-white/10"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteListing(l.id)}
                            aria-label="Delete listing"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-10 text-center">
                    <p className="font-display text-lg font-semibold text-white">No listings yet</p>
                    <p className="mt-1 text-sm text-slate-400">
                      Submit your first original digital product or creative service for review.
                    </p>
                    {data?.profile && (
                      <button
                        type="button"
                        onClick={openNewListing}
                        className="mt-5 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-violet-600 px-5 text-xs font-semibold text-white"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Create Listing</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Enquiries Tab */}
            {tab === 'enquiries' && (
              <div className="mt-6 space-y-4">
                {data && data.enquiries.length > 0 ? (
                  data.enquiries.map((enq) => (
                    <div
                      key={enq.id}
                      className="rounded-2xl border border-white/10 bg-[#0b1024] p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-display text-base font-semibold text-white">
                          {enq.subject}
                        </h3>
                        <span className="text-xs text-cyan-300">{enq.status}</span>
                      </div>
                      <p className="text-xs text-slate-400">
                        From {enq.buyerDisplayName} on {enq.listingTitle}
                      </p>
                      <p className="text-sm text-slate-200">{enq.message}</p>
                      {enq.sellerReply && (
                        <div className="rounded-xl border border-cyan-400/20 bg-[#050816] p-3 text-xs text-slate-300">
                          Your reply: {enq.sellerReply}
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={replyDrafts[enq.id] || ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [enq.id]: e.target.value }))
                          }
                          placeholder="Write a reply..."
                          className="min-h-[40px] flex-1 rounded-xl border border-white/15 bg-[#050816] px-3 text-xs text-white"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleReplyEnquiry(enq.id)}
                          className="min-h-[40px] rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500"
                        >
                          Reply
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-10 text-center text-sm text-slate-400">
                    No buyer enquiries yet.
                  </div>
                )}
              </div>
            )}

            {/* Active Conversations Tab */}
            {tab === 'conversations' && (
              <div className="mt-6 space-y-3">
                {data && data.conversations.length > 0 ? (
                  data.conversations.map((conv) => (
                    <div
                      key={conv.id}
                      className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#0b1024] p-5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-base font-semibold text-white">
                            {conv.buyerDisplayName}
                          </h3>
                          {conv.unreadCount > 0 && (
                            <span className="rounded bg-cyan-400 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#050816]">
                              {conv.unreadCount} unread
                            </span>
                          )}
                          {conv.latestDeliveryStatus && (
                            <span className="text-xs text-amber-300">
                              {DELIVERY_STATUS_LABELS[conv.latestDeliveryStatus] ?? conv.latestDeliveryStatus}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-cyan-300">
                          {conv.listingTitle} · Discussed:{' '}
                          <span className="font-mono-num">
                            {formatMarketplacePrice(conv.agreedPriceInr)}
                          </span>
                        </p>
                        {conv.lastMessagePreview && (
                          <p className="mt-1 truncate text-xs text-slate-400">
                            {conv.lastMessagePreview}
                          </p>
                        )}
                      </div>
                      <Link
                        to={`/shop/messages/${conv.id}`}
                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 text-xs font-semibold text-white hover:brightness-110"
                      >
                        <span>Open Chat / /final</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-10 text-center text-sm text-slate-400">
                    No buyer conversations yet. When buyers click Contact Seller on your listing,
                    threads appear here.
                  </div>
                )}
              </div>
            )}

            {/* Deliveries Tab */}
            {tab === 'deliveries' && (
              <div className="mt-6 space-y-3">
                {data && data.deliveries.length > 0 ? (
                  data.deliveries.map((del) => (
                    <div
                      key={del.id}
                      className="rounded-2xl border border-white/10 bg-[#0b1024] p-5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-display text-base font-semibold text-white">
                            {del.listingTitle} · Delivery v{del.versionNumber}
                          </p>
                          <p className="text-xs text-slate-400">
                            Buyer: {del.buyerDisplayName} ·{' '}
                            {new Date(del.createdAt).toLocaleString('en-IN')}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            del.status === 'accepted'
                              ? 'text-emerald-300'
                              : del.status === 'revision_requested'
                                ? 'text-amber-300'
                                : 'text-cyan-300'
                          }`}
                        >
                          {DELIVERY_STATUS_LABELS[del.status] ?? del.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{del.description}</p>
                      <div className="flex flex-wrap gap-2 text-[11px] text-slate-400">
                        {del.files.map((f) => (
                          <span
                            key={f.id}
                            className="rounded border border-white/10 bg-[#050816] px-2 py-1"
                          >
                            {f.originalName} · {f.isQuarantined ? 'Quarantined' : FILE_SCAN_LABELS[f.scanStatus]}
                          </span>
                        ))}
                      </div>
                      {del.buyerResponseNote && (
                        <p className="rounded-lg border border-amber-400/30 bg-amber-500/10 p-2.5 text-xs text-amber-100">
                          Revision request: {del.buyerResponseNote}
                        </p>
                      )}
                      <div>
                        <Link
                          to={`/shop/messages/${del.conversationId}`}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-cyan-400/35 px-3 text-xs text-cyan-200 hover:bg-cyan-500/10"
                        >
                          <span>Open Conversation</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-10 text-center text-sm text-slate-400">
                    No final deliveries yet. Type <code className="text-cyan-300">/final</code>{' '}
                    inside any buyer conversation to submit completed work.
                  </div>
                )}
              </div>
            )}

            {/* Notifications Tab */}
            {tab === 'notifications' && (
              <div className="mt-6 space-y-3">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleMarkNotificationsRead()}
                    className="text-xs text-cyan-300 hover:underline"
                  >
                    Mark all read
                  </button>
                </div>
                {data && data.notifications.length > 0 ? (
                  data.notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-2xl border p-4 ${
                        n.isRead
                          ? 'border-white/10 bg-[#0b1024]'
                          : 'border-cyan-400/35 bg-cyan-500/5'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-white">{n.title}</p>
                        <span className="text-[11px] text-slate-500">
                          {new Date(n.createdAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300">{n.body}</p>
                      {n.conversationId && (
                        <Link
                          to={`/shop/messages/${n.conversationId}`}
                          className="mt-2 inline-flex items-center gap-1 text-xs text-cyan-300 hover:underline"
                        >
                          <span>View thread</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-10 text-center text-sm text-slate-400">
                    No notifications yet.
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </ShopShell>
  );
}
