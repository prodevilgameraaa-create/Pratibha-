import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Search, ShieldCheck, Store } from 'lucide-react';
import { ProductCard } from '../../components/shop/ProductCard.tsx';
import { ShopCategoryIcon } from '../../components/shop/ShopCategoryIcon.tsx';
import { ShopShell } from '../../components/shop/ShopShell.tsx';
import { SHOP_HERO_IMAGE, getCategoryArtwork } from '../../components/shop/shopAssets.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import {
  fetchBuyerWishlist,
  fetchShopHome,
  toggleBuyerWishlist,
} from '../../services/marketplaceClient.ts';
import type { ShopHomePayload } from '../../types/marketplace.ts';

function EmptyCatalogNotice({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0b1024]/70 px-6 py-10 text-center">
      <p className="font-display text-base font-semibold text-white">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">{description}</p>
      <Link
        to="/shop/seller"
        className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-cyan-400/35 px-4 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/10"
      >
        <span>Submit the first listing</span>
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

export default function ShopHomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState<ShopHomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchShopHome()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load Shop.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setWishlistIds(new Set());
      return;
    }
    fetchBuyerWishlist()
      .then((list) => setWishlistIds(new Set(list.map((l) => l.id))))
      .catch(() => {});
  }, [user]);

  const handleToggleWishlist = async (listingId: string) => {
    if (!user) {
      navigate('/account');
      return;
    }
    try {
      const wishlisted = await toggleBuyerWishlist(listingId);
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (wishlisted) next.add(listingId);
        else next.delete(listingId);
        return next;
      });
    } catch {
      // Ignore silent failure
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/shop/categories?q=${encodeURIComponent(q)}` : '/shop/categories');
  };

  return (
    <ShopShell>
      {/* Cinematic Hero Section */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="absolute inset-0">
          <img
            src={SHOP_HERO_IMAGE}
            alt="PRATIBHA Shop digital marketplace studio showcase"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#050816] via-[#050816]/88 to-[#050816]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050816] via-transparent to-[#050816]/40" />
        </div>

        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold tracking-wide text-cyan-300">
              PRATIBHA Shop · Learn. Create. Sell.
            </p>
            <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08] [text-wrap:balance]">
              Your Skills Deserve a Marketplace.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
              Discover digital products, creative services and original work from talented creators.
            </p>

            {/* Primary Search Bar */}
            <form
              onSubmit={handleSearchSubmit}
              className="mt-8 flex max-w-xl flex-col gap-2.5 sm:flex-row"
              role="search"
            >
              <label htmlFor="shop-hero-search" className="sr-only">
                Search products, templates, services, or creators
              </label>
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-4 z-10 h-4 w-4 -translate-y-1/2 text-slate-300" />
                <input
                  id="shop-hero-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search templates, designs, services..."
                  className="min-h-[48px] w-full rounded-xl border border-white/15 bg-[#0b1024]/90 pr-4 pl-11 text-sm text-white placeholder:text-slate-400 backdrop-blur-sm focus:border-cyan-400/60 focus:outline-none focus:ring-2 focus:ring-cyan-400/25"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 text-sm font-semibold text-white transition-all hover:brightness-110 whitespace-nowrap shrink-0"
              >
                <span>Explore</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
              <span className="font-mono-num">
                {data ? `${data.stats.activeCategories} categories` : '10 categories'}
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="font-mono-num">
                {data ? `${data.stats.publishedListings} published listings` : 'Curated catalog'}
              </span>
              <span aria-hidden="true" className="hidden text-slate-600 sm:inline">
                ·
              </span>
              <Link
                to="/shop/seller"
                className="underline decoration-white/25 underline-offset-4 hover:text-cyan-300"
              >
                Become a seller
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-20 px-4 pt-16 sm:px-6 lg:px-8">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        {/* Direct Buyer-Seller Policy Notice */}
        {data && (
          <section className="flex flex-col gap-3 rounded-2xl border border-cyan-400/25 bg-[#0b1024] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" />
              <div>
                <p className="text-sm font-semibold text-white">
                  {data.policy.label}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  {data.policy.notice}
                </p>
              </div>
            </div>
            <Link
              to="/shop/categories"
              className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-lg border border-white/15 px-3.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white whitespace-nowrap"
            >
              Browse Catalog
            </Link>
          </section>
        )}

        {/* Browse Categories */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Browse Categories
              </h2>
              <p className="mt-1.5 text-sm text-slate-400">
                Explore ten disciplines across digital products, templates, and creative services.
              </p>
            </div>
            <Link
              to="/shop/categories"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
            >
              <span>View all listings</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-40 animate-pulse rounded-2xl border border-white/10 bg-[#0b1024]"
                />
              ))}
            </div>
          ) : (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {(data?.categories ?? []).map((cat) => {
                const art = getCategoryArtwork(cat.slug);
                return (
                  <Link
                    key={cat.id}
                    to={`/shop/category/${cat.slug}`}
                    className="group relative flex min-h-[156px] flex-col justify-end overflow-hidden rounded-2xl border border-white/10 bg-[#0b1024] p-4 transition-transform duration-200 hover:-translate-y-0.5 hover:border-cyan-400/45"
                  >
                    {art && (
                      <>
                        <img
                          src={art}
                          alt={cat.name}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover opacity-60 transition-transform duration-300 group-hover:scale-105 group-hover:opacity-75"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#050816]/95 via-[#050816]/55 to-[#050816]/15" />
                      </>
                    )}
                    <div className="relative z-10">
                      <ShopCategoryIcon
                        iconKey={cat.iconKey}
                        className="h-5 w-5 text-cyan-300"
                      />
                      <h3 className="mt-2.5 font-display text-sm font-semibold leading-snug text-white group-hover:text-cyan-200">
                        {cat.name}
                      </h3>
                      <p className="mt-0.5 font-mono-num text-xs text-slate-400">
                        {cat.publishedCount} {cat.publishedCount === 1 ? 'listing' : 'listings'}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Featured Products */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Featured Products
              </h2>
              <p className="mt-1.5 text-sm text-slate-400">
                Original work reviewed and highlighted by the PRATIBHA team.
              </p>
            </div>
          </div>

          <div className="mt-8">
            {loading ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-80 animate-pulse rounded-2xl border border-white/10 bg-[#0b1024]"
                  />
                ))}
              </div>
            ) : data && data.featuredListings.length > 0 ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {data.featuredListings.map((listing) => (
                  <ProductCard
                    key={listing.id}
                    listing={listing}
                    wishlisted={wishlistIds.has(listing.id)}
                    onToggleWishlist={(id) => void handleToggleWishlist(id)}
                  />
                ))}
              </div>
            ) : (
              <EmptyCatalogNotice
                title="Featured creations will appear here after review"
                description="Every listing is checked before going live so buyers only see real, original digital products and creative services."
              />
            )}
          </div>
        </section>

        {/* Trending & Recently Added */}
        <section className="space-y-16">
          <div>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Trending Creations
                </h2>
                <p className="mt-1.5 text-sm text-slate-400">
                  Ranked strictly by real product page views from visitors.
                </p>
              </div>
              <Link
                to="/shop/categories?sort=trending"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
              >
                <span>See trending</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-8">
              {data && data.trendingListings.length > 0 ? (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {data.trendingListings.map((listing) => (
                    <ProductCard
                      key={listing.id}
                      listing={listing}
                      wishlisted={wishlistIds.has(listing.id)}
                      onToggleWishlist={(id) => void handleToggleWishlist(id)}
                    />
                  ))}
                </div>
              ) : (
                <EmptyCatalogNotice
                  title="No trending products yet"
                  description="As published listings receive real views from students and buyers, the most visited creations surface here automatically."
                />
              )}
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Recently Added
                </h2>
                <p className="mt-1.5 text-sm text-slate-400">
                  Latest approved work published by PRATIBHA creators.
                </p>
              </div>
              <Link
                to="/shop/categories?sort=newest"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
              >
                <span>Browse newest</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-8">
              {data && data.recentListings.length > 0 ? (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {data.recentListings.map((listing) => (
                    <ProductCard
                      key={listing.id}
                      listing={listing}
                      wishlisted={wishlistIds.has(listing.id)}
                      onToggleWishlist={(id) => void handleToggleWishlist(id)}
                    />
                  ))}
                </div>
              ) : (
                <EmptyCatalogNotice
                  title="Fresh releases are coming soon"
                  description="Have a template, poster kit, study resource, or service ready? Submit it through your Seller Dashboard for review."
                />
              )}
            </div>
          </div>
        </section>

        {/* Featured Creators */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Featured Creators
              </h2>
              <p className="mt-1.5 text-sm text-slate-400">
                Real creator profiles with verified status granted only after manual review.
              </p>
            </div>
            <Link
              to="/shop/creators"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
            >
              <span>All creators</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8">
            {data && data.featuredCreators.length > 0 ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {data.featuredCreators.map((creator) => (
                  <Link
                    key={creator.userId}
                    to={`/shop/creator/${creator.handle}`}
                    className="group flex flex-col rounded-2xl border border-white/10 bg-[#0b1024] p-5 transition-transform duration-200 hover:-translate-y-0.5 hover:border-violet-400/40"
                  >
                    <div className="flex items-center gap-3.5">
                      {creator.avatarUrl ? (
                        <img
                          src={creator.avatarUrl}
                          alt={creator.displayName}
                          referrerPolicy="no-referrer"
                          className="h-12 w-12 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600/40 to-cyan-500/30 font-display text-base font-bold text-white">
                          {creator.displayName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate font-display text-base font-semibold text-white group-hover:text-cyan-200">
                          <span className="truncate">{creator.displayName}</span>
                          {creator.isVerified && (
                            <BadgeCheck
                              className="h-4 w-4 shrink-0 text-cyan-400"
                              aria-label="Verified creator"
                            />
                          )}
                        </p>
                        <p className="truncate text-xs text-slate-400">
                          @{creator.handle}
                          <span aria-hidden="true" className="mx-1.5 text-slate-600">
                            ·
                          </span>
                          <span className="font-mono-num">
                            {creator.publishedListingsCount}{' '}
                            {creator.publishedListingsCount === 1 ? 'listing' : 'listings'}
                          </span>
                        </p>
                      </div>
                    </div>
                    {creator.bio && (
                      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-400">
                        {creator.bio}
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-[#0b1024]/70 px-6 py-8 text-center">
                <p className="text-sm font-medium text-white">No public creator profiles yet</p>
                <p className="mt-1 text-xs text-slate-400">
                  Be among the first creators to build a profile and showcase original work on PRATIBHA Shop.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Become a Seller CTA */}
        <section className="rounded-3xl border border-violet-500/30 bg-gradient-to-br from-[#0e1330] via-[#0b1024] to-[#081a2c] p-8 sm:p-12">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                <Store className="h-4 w-4" />
                <span>Learn. Create. Sell.</span>
              </div>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl [text-wrap:balance]">
                Turn what you learned into original digital products and services.
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
                Set up your creator profile, upload previews, and submit your work for quality review.
                Buyers contact you privately in PRATIBHA Messages, you arrange payment independently,
                and deliver finished work through the <code className="text-cyan-300">/final</code>{' '}
                gateway. Creators under 18 participate with parent or legal guardian safeguards.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
              <Link
                to="/shop/seller"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 text-sm font-semibold text-white transition-all hover:brightness-110 whitespace-nowrap"
              >
                <span>Become a Seller</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/skill-library"
                className="inline-flex min-h-[46px] items-center rounded-xl border border-white/15 px-5 text-sm font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white whitespace-nowrap"
              >
                Learn Skills First
              </Link>
            </div>
          </div>
        </section>
      </div>
    </ShopShell>
  );
}
