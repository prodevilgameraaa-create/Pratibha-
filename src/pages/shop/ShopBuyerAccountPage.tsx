import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Heart, MessageSquare, ShieldCheck } from 'lucide-react';
import { ProductCard } from '../../components/shop/ProductCard.tsx';
import { ShopShell } from '../../components/shop/ShopShell.tsx';
import { useAuth } from '../../hooks/useAuth.tsx';
import { DIRECT_PAYMENT_POLICY_NOTICE } from '../../lib/directMarketplaceRules.ts';
import {
  fetchBuyerEnquiries,
  fetchBuyerWishlist,
  fetchShopConversations,
  toggleBuyerWishlist,
} from '../../services/marketplaceClient.ts';
import type {
  MarketplaceConversationSummary,
  MarketplaceEnquiry,
  MarketplaceListingPublic,
} from '../../types/marketplace.ts';

type BuyerTab = 'wishlist' | 'enquiries';

export default function ShopBuyerAccountPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<BuyerTab>('wishlist');
  const [wishlist, setWishlist] = useState<MarketplaceListingPublic[]>([]);
  const [enquiries, setEnquiries] = useState<MarketplaceEnquiry[]>([]);
  const [conversations, setConversations] = useState<MarketplaceConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [w, e, convs] = await Promise.all([
        fetchBuyerWishlist(),
        fetchBuyerEnquiries(),
        fetchShopConversations(),
      ]);
      setWishlist(w);
      setEnquiries(e);
      setConversations(convs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your saved items.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const unreadMessages = conversations.reduce((sum, c) => sum + c.unreadCount, 0);

  const handleToggleWishlist = async (listingId: string) => {
    try {
      await toggleBuyerWishlist(listingId);
      setWishlist((prev) => prev.filter((item) => item.id !== listingId));
    } catch {
      // Ignore silent failure
    }
  };

  return (
    <ShopShell unreadCountOverride={unreadMessages}>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-xs font-medium text-cyan-300">PRATIBHA Shop · Buyer Hub</p>
            <h1 className="mt-1 font-display text-3xl font-bold text-white">Saved &amp; Enquiries</h1>
            <p className="mt-1.5 text-sm text-slate-400">
              Jump into your direct conversations, review saved listings, and track past enquiries.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/shop/messages"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 text-xs font-semibold text-white hover:brightness-110"
            >
              <MessageSquare className="h-4 w-4" />
              <span>Open Messages ({unreadMessages})</span>
            </Link>
            <Link
              to="/shop/categories"
              className="inline-flex min-h-[40px] items-center rounded-xl border border-white/15 px-4 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-white"
            >
              Browse Shop
            </Link>
          </div>
        </div>

        {/* Direct Buyer-Seller Notice */}
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-cyan-400/25 bg-[#0b1024] p-4 text-xs leading-relaxed text-slate-300">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" />
          <p>{DIRECT_PAYMENT_POLICY_NOTICE}</p>
        </div>

        {!user ? (
          <div className="mt-8 rounded-2xl border border-white/10 bg-[#0b1024] p-10 text-center">
            <Heart className="mx-auto h-10 w-10 text-cyan-300" />
            <h2 className="mt-3 font-display text-xl font-bold text-white">
              Sign in to access your Saved Hub
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
              Save favorite listings, contact sellers directly, and receive completed deliveries
              inside your PRATIBHA account.
            </p>
            <Link
              to="/account"
              className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 text-sm font-semibold text-white hover:brightness-110"
            >
              Sign In / Create Account
            </Link>
          </div>
        ) : (
          <>
            {/* Quick link to active conversations */}
            <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#0b1024] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-display text-base font-semibold text-white">
                  Private Conversations &amp; Deliveries
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {conversations.length} active conversation
                  {conversations.length === 1 ? '' : 's'}
                  {unreadMessages > 0 ? ` · ${unreadMessages} unread` : ''}
                </p>
              </div>
              <Link
                to="/shop/messages"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-cyan-400/35 px-4 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/10"
              >
                <span>Go to Inbox</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
              {[
                { id: 'wishlist' as BuyerTab, label: `Saved (${wishlist.length})`, icon: Heart },
                {
                  id: 'enquiries' as BuyerTab,
                  label: `Legacy Enquiries (${enquiries.length})`,
                  icon: MessageSquare,
                },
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

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200"
              >
                {error}
              </div>
            )}

            {loading ? (
              <div className="mt-6 h-52 animate-pulse rounded-2xl border border-white/10 bg-[#0b1024]" />
            ) : (
              <div className="mt-6">
                {tab === 'wishlist' &&
                  (wishlist.length > 0 ? (
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {wishlist.map((item) => (
                        <ProductCard
                          key={item.id}
                          listing={item}
                          wishlisted
                          onToggleWishlist={(id) => void handleToggleWishlist(id)}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-10 text-center">
                      <p className="font-display text-lg font-semibold text-white">
                        No saved listings yet
                      </p>
                      <p className="mt-1 text-sm text-slate-400">
                        Tap the heart icon on any product to save it here.
                      </p>
                    </div>
                  ))}

                {tab === 'enquiries' &&
                  (enquiries.length > 0 ? (
                    <div className="space-y-4">
                      {enquiries.map((enq) => (
                        <div
                          key={enq.id}
                          className="rounded-2xl border border-white/10 bg-[#0b1024] p-5"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h3 className="font-display text-base font-semibold text-white">
                              {enq.subject}
                            </h3>
                            <span className="text-xs text-cyan-300">{enq.status}</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-400">
                            Listing:{' '}
                            <Link
                              to={`/shop/product/${enq.listingSlug}`}
                              className="text-slate-200 hover:underline"
                            >
                              {enq.listingTitle}
                            </Link>{' '}
                            · Creator: {enq.sellerDisplayName}
                          </p>
                          <p className="mt-3 text-sm text-slate-300">{enq.message}</p>
                          {enq.sellerReply && (
                            <div className="mt-3 rounded-xl border border-cyan-400/20 bg-[#050816] p-3.5 text-xs text-slate-200">
                              <p className="font-semibold text-cyan-300">Creator reply</p>
                              <p className="mt-1 leading-relaxed">{enq.sellerReply}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-10 text-center">
                      <p className="font-display text-lg font-semibold text-white">
                        No legacy enquiries
                      </p>
                      <p className="mt-1 text-sm text-slate-400">
                        Use Contact Seller on any product page to open a direct private chat.
                      </p>
                    </div>
                  ))}
              </div>
            )}
          </>
        )}
      </div>
    </ShopShell>
  );
}
