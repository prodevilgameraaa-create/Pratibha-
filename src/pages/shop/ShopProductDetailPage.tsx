import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BadgeCheck,
  Flag,
  Heart,
  MessageSquare,
  Package,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { ProductCard } from '../../components/shop/ProductCard.tsx';
import { ShopShell } from '../../components/shop/ShopShell.tsx';
import { getCategoryArtwork, getCategoryGradient } from '../../components/shop/shopAssets.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import { DIRECT_PAYMENT_POLICY_NOTICE } from '../../lib/directMarketplaceRules.ts';
import {
  AVAILABILITY_LABELS,
  PRODUCT_TYPE_LABELS,
  REPORT_REASON_LABELS,
  formatMarketplacePrice,
} from '../../lib/marketplaceRules.ts';
import {
  fetchBuyerWishlist,
  fetchShopListingDetail,
  reportMarketplaceListing,
  startOrOpenConversation,
  toggleBuyerWishlist,
} from '../../services/marketplaceClient.ts';
import type { MarketplaceListingPublic, MarketplaceReportReason } from '../../types/marketplace.ts';

export default function ShopProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [listing, setListing] = useState<MarketplaceListingPublic | null>(null);
  const [related, setRelated] = useState<MarketplaceListingPublic[]>([]);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [wishlisted, setWishlisted] = useState(false);
  const [busyContact, setBusyContact] = useState(false);

  // Report modal/panel
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState<MarketplaceReportReason>('misleading');
  const [reportDetails, setReportDetails] = useState('');
  const [busyReport, setBusyReport] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);
    setActiveImgIdx(0);
    setImgFailed(false);
    fetchShopListingDetail(slug)
      .then((res) => {
        if (!active) return;
        setListing(res.listing);
        setRelated(res.related);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Listing not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!user || !listing) {
      setWishlisted(false);
      return;
    }
    fetchBuyerWishlist()
      .then((list) => setWishlisted(list.some((item) => item.id === listing.id)))
      .catch(() => {});
  }, [user, listing]);

  const gallery =
    listing && listing.previewImages.length > 0
      ? listing.previewImages
      : listing
        ? [getCategoryArtwork(listing.categorySlug)].filter((u): u is string => Boolean(u))
        : [];
  const currentHero = !imgFailed ? gallery[activeImgIdx] ?? null : null;

  const isOwnListing = Boolean(user && listing && user.id === listing.sellerUserId);

  const handleContactSeller = async () => {
    if (!listing) return;
    if (!user) {
      navigate('/account');
      return;
    }
    setBusyContact(true);
    setNotice(null);
    setError(null);
    try {
      const res = await startOrOpenConversation(listing.id);
      navigate(`/shop/messages/${res.conversation.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start conversation with seller.');
    } finally {
      setBusyContact(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!listing) return;
    if (!user) {
      navigate('/account');
      return;
    }
    try {
      const next = await toggleBuyerWishlist(listing.id);
      setWishlisted(next);
      setNotice(next ? 'Saved to your wishlist.' : 'Removed from your wishlist.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update wishlist.');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listing) return;
    setBusyReport(true);
    setError(null);
    setNotice(null);
    try {
      await reportMarketplaceListing(listing.id, reportReason, reportDetails);
      setShowReport(false);
      setReportDetails('');
      setNotice('Thank you. Your report has been queued for platform owner review.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setBusyReport(false);
    }
  };

  return (
    <ShopShell>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        {loading ? (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="aspect-[4/3] animate-pulse rounded-2xl border border-white/10 bg-[#0b1024] lg:col-span-7" />
            <div className="h-96 animate-pulse rounded-2xl border border-white/10 bg-[#0b1024] lg:col-span-5" />
          </div>
        ) : !listing ? (
          <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-10 text-center">
            <p className="font-display text-xl font-bold text-white">Listing unavailable</p>
            <p className="mt-2 text-sm text-slate-400">
              {error || 'This listing may still be pending review or has been removed.'}
            </p>
            <Link
              to="/shop"
              className="mt-6 inline-flex min-h-[42px] items-center rounded-xl bg-violet-600 px-5 text-sm font-semibold text-white"
            >
              Back to Shop
            </Link>
          </div>
        ) : (
          <>
            <nav aria-label="Breadcrumb" className="mb-6 text-xs text-slate-400">
              <Link to="/shop" className="hover:text-cyan-300">
                Shop
              </Link>
              <span aria-hidden="true" className="mx-1.5 text-slate-600">
                /
              </span>
              <Link to={`/shop/category/${listing.categorySlug}`} className="hover:text-cyan-300">
                {listing.categoryName}
              </Link>
              <span aria-hidden="true" className="mx-1.5 text-slate-600">
                /
              </span>
              <span className="text-slate-200">{listing.title}</span>
            </nav>

            {notice && (
              <div
                role="status"
                className="mb-6 rounded-xl border border-cyan-400/35 bg-cyan-500/10 p-3.5 text-xs text-cyan-100"
              >
                {notice}
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200"
              >
                {error}
              </div>
            )}

            <div className="grid items-start gap-8 lg:grid-cols-12">
              {/* Left Gallery & Description */}
              <div className="space-y-8 lg:col-span-7">
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b1024]">
                  <div className="aspect-[4/3] w-full bg-[#080d1f]">
                    {currentHero ? (
                      <img
                        src={currentHero}
                        alt={listing.title}
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div
                        className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${getCategoryGradient(listing.categorySlug)}`}
                      >
                        <Package className="h-12 w-12 text-cyan-300/60" />
                        <span className="mt-2 text-xs text-slate-400">Preview unavailable</span>
                      </div>
                    )}
                  </div>

                  {gallery.length > 1 && (
                    <div className="flex gap-2.5 overflow-x-auto border-t border-white/10 p-3">
                      {gallery.map((url, idx) => (
                        <button
                          key={url}
                          type="button"
                          onClick={() => {
                            setActiveImgIdx(idx);
                            setImgFailed(false);
                          }}
                          className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border ${
                            idx === activeImgIdx
                              ? 'border-cyan-400'
                              : 'border-white/10 opacity-70 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={url}
                            alt={`${listing.title} preview ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h2 className="font-display text-xl font-bold text-white">About this work</h2>
                  <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                    {listing.description}
                  </div>
                </div>

                {listing.deliverableSummary && (
                  <div className="border-t border-white/10 pt-6">
                    <h2 className="font-display text-lg font-semibold text-white">
                      What is included
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {listing.deliverableSummary}
                    </p>
                  </div>
                )}
              </div>

              {/* Right Sticky Purchase / Enquiry Module */}
              <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
                <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-6">
                  <p className="text-xs text-slate-400">
                    {listing.categoryName}
                    <span aria-hidden="true" className="mx-1.5 text-slate-600">
                      ·
                    </span>
                    {PRODUCT_TYPE_LABELS[listing.productType]}
                  </p>

                  <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-white">
                    {listing.title}
                  </h1>

                  <div className="mt-4 flex items-baseline justify-between gap-4 border-y border-white/10 py-4">
                    <span className="font-mono-num text-3xl font-bold text-white">
                      {formatMarketplacePrice(listing.priceInr)}
                    </span>
                    <span className="text-xs font-medium text-cyan-300">
                      {AVAILABILITY_LABELS[listing.availabilityStatus]}
                    </span>
                  </div>

                  {listing.creator.ageGroup === 'under_18_with_guardian' && (
                    <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-100">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                      <span>
                        Young creator listing (guardian safeguards active). Contact-info sharing
                        (phone, email, UPI ID, external chat links) is automatically restricted in
                        private messaging.{' '}
                        {listing.creator.guardianVerified
                          ? 'Guardian verified by PRATIBHA.'
                          : 'Guardian review pending.'}
                      </span>
                    </div>
                  )}

                  <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-cyan-400/25 bg-[#050816] p-3 text-[11px] leading-relaxed text-slate-300">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                    <span>{DIRECT_PAYMENT_POLICY_NOTICE}</span>
                  </div>

                  <div className="mt-5 space-y-2.5">
                    {!isOwnListing && (
                      <>
                        <button
                          type="button"
                          disabled={busyContact}
                          onClick={() => void handleContactSeller()}
                          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 text-sm font-bold tracking-wide text-white transition-all hover:brightness-110 disabled:opacity-50"
                        >
                          <MessageSquare className="h-4 w-4" />
                          <span>{busyContact ? 'OPENING CHAT...' : 'CONTACT SELLER'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleToggleWishlist()}
                          className={`inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                            wishlisted
                              ? 'border-violet-400/60 bg-violet-600/20 text-violet-100'
                              : 'border-white/15 text-slate-200 hover:border-cyan-400/50 hover:text-white'
                          }`}
                        >
                          <Heart className={`h-4 w-4 ${wishlisted ? 'fill-current' : ''}`} />
                          <span>{wishlisted ? 'Saved to Wishlist' : 'Save to Wishlist'}</span>
                        </button>
                      </>
                    )}

                    {isOwnListing && (
                      <Link
                        to="/shop/seller"
                        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-cyan-400/40 px-4 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/10"
                      >
                        Manage this listing in Seller Dashboard
                      </Link>
                    )}
                  </div>

                  {/* Published metadata & report */}
                  <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-slate-400">
                    <span>
                      Published{' '}
                      {listing.publishedAt
                        ? new Date(listing.publishedAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : 'Pending review'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowReport((p) => !p)}
                      className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-300"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      <span>Report</span>
                    </button>
                  </div>

                  {showReport && (
                    <form
                      onSubmit={(e) => void handleReportSubmit(e)}
                      className="mt-4 space-y-3 border-t border-white/10 pt-4"
                    >
                      <p className="text-xs font-semibold text-rose-200">Report this listing</p>
                      <select
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value as MarketplaceReportReason)}
                        aria-label="Report reason"
                        className="min-h-[40px] w-full rounded-xl border border-white/15 bg-[#050816] px-3 text-xs text-white"
                      >
                        {Object.entries(REPORT_REASON_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                      <textarea
                        rows={3}
                        maxLength={1000}
                        value={reportDetails}
                        onChange={(e) => setReportDetails(e.target.value)}
                        placeholder="Optional context for our moderation team..."
                        className="w-full rounded-xl border border-white/15 bg-[#050816] px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="submit"
                        disabled={busyReport}
                        className="min-h-[38px] w-full rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
                      >
                        {busyReport ? 'Submitting...' : 'Submit Report'}
                      </button>
                    </form>
                  )}
                </div>

                {/* Creator Profile Card */}
                <Link
                  to={`/shop/creator/${listing.creator.handle}`}
                  className="flex items-center gap-3.5 rounded-2xl border border-white/10 bg-[#0b1024] p-5 transition-colors hover:border-cyan-400/40"
                >
                  {listing.creator.avatarUrl ? (
                    <img
                      src={listing.creator.avatarUrl}
                      alt={listing.creator.displayName}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600/40 to-cyan-500/30 font-display text-base font-bold text-white">
                      {listing.creator.displayName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-400">Created by</p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-display text-base font-semibold text-white">
                      <span className="truncate">{listing.creator.displayName}</span>
                      {listing.creator.isVerified && (
                        <BadgeCheck
                          className="h-4 w-4 shrink-0 text-cyan-400"
                          aria-label="Verified creator"
                        />
                      )}
                    </p>
                    <p className="text-xs text-slate-400">@{listing.creator.handle}</p>
                  </div>
                </Link>
              </aside>
            </div>

            {related.length > 0 && (
              <section className="mt-20 border-t border-white/10 pt-14">
                <h2 className="font-display text-2xl font-bold text-white">Related Creations</h2>
                <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {related.map((item) => (
                    <ProductCard key={item.id} listing={item} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </ShopShell>
  );
}
