import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal } from 'lucide-react';
import { ProductCard } from '../../components/shop/ProductCard.tsx';
import { ShopCategoryIcon } from '../../components/shop/ShopCategoryIcon.tsx';
import { ShopShell } from '../../components/shop/ShopShell.tsx';
import { useAuth } from '../../hooks/useAuth.tsx';
import { PRODUCT_TYPE_LABELS } from '../../lib/marketplaceRules.ts';
import {
  fetchBuyerWishlist,
  fetchShopCategories,
  fetchShopListings,
  toggleBuyerWishlist,
} from '../../services/marketplaceClient.ts';
import type { MarketplaceCategory, MarketplaceListingPublic } from '../../types/marketplace.ts';

export default function ShopCategoriesPage() {
  const { slug: routeCategorySlug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [listings, setListings] = useState<MarketplaceListingPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());

  const activeCategorySlug = routeCategorySlug || searchParams.get('category') || 'all';
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [productType, setProductType] = useState(searchParams.get('type') || 'all');
  const [availability, setAvailability] = useState(searchParams.get('availability') || 'all');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');

  useEffect(() => {
    fetchShopCategories()
      .then(setCategories)
      .catch(() => {});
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

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchShopListings({
      q: searchParams.get('q') || '',
      category: activeCategorySlug,
      type: productType,
      availability,
      maxPrice,
      sort,
    })
      .then((res) => {
        if (active) setListings(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load listings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeCategorySlug, searchParams, productType, availability, maxPrice, sort]);

  const activeCategory = categories.find((c) => c.slug === activeCategorySlug) ?? null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    if (query.trim()) next.set('q', query.trim());
    else next.delete('q');
    setSearchParams(next);
  };

  const handleCategorySelect = (slug: string) => {
    if (slug === 'all') {
      navigate('/shop/categories');
    } else {
      navigate(`/shop/category/${slug}`);
    }
  };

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

  const handleResetFilters = () => {
    setQuery('');
    setProductType('all');
    setAvailability('all');
    setSort('featured');
    setMaxPrice('');
    navigate('/shop/categories');
  };

  return (
    <ShopShell>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-8">
          <div>
            <p className="text-xs font-medium text-cyan-300">
              <Link to="/shop" className="hover:underline">
                Shop
              </Link>
              <span aria-hidden="true" className="mx-1.5 text-slate-600">
                /
              </span>
              <span>{activeCategory ? activeCategory.name : 'All Categories'}</span>
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {activeCategory ? activeCategory.name : 'Explore Marketplace'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              {activeCategory
                ? activeCategory.description
                : 'Filter approved digital products, templates, study resources, and creative services.'}
            </p>
          </div>
          <Link
            to="/shop/seller"
            className="inline-flex min-h-[40px] items-center rounded-xl border border-white/15 px-4 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-white whitespace-nowrap"
          >
            Sell in this category
          </Link>
        </div>

        {/* Category Segmented Bar */}
        <div
          className="mt-6 flex flex-wrap gap-2 pb-2"
          role="tablist"
          aria-label="Marketplace categories"
        >
          <button
            type="button"
            onClick={() => handleCategorySelect('all')}
            className={`inline-flex min-h-[38px] shrink-0 items-center rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeCategorySlug === 'all'
                ? 'bg-violet-600 text-white'
                : 'bg-[#0b1024] text-slate-300 hover:bg-[#111833] hover:text-white'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleCategorySelect(cat.slug)}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeCategorySlug === cat.slug
                  ? 'bg-violet-600 text-white'
                  : 'bg-[#0b1024] text-slate-300 hover:bg-[#111833] hover:text-white'
              }`}
            >
              <ShopCategoryIcon iconKey={cat.iconKey} className="h-3.5 w-3.5" />
              <span>{cat.name}</span>
              <span className="font-mono-num opacity-70">({cat.publishedCount})</span>
            </button>
          ))}
        </div>

        {/* Search & Filters */}
        <div className="mt-5 grid gap-3 rounded-2xl border border-white/10 bg-[#0b1024] p-4 lg:grid-cols-12">
          <form onSubmit={handleSearch} className="flex gap-2 lg:col-span-4">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, creator, keyword..."
                aria-label="Search listings"
                className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#050816] pr-3 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/15 whitespace-nowrap"
            >
              Search
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:col-span-8">
            <select
              aria-label="Filter by product type"
              value={productType}
              onChange={(e) => setProductType(e.target.value)}
              className="min-h-[42px] rounded-xl border border-white/10 bg-[#050816] px-3 text-xs text-slate-200 focus:border-cyan-400/50 focus:outline-none"
            >
              <option value="all">All Types</option>
              {Object.entries(PRODUCT_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by availability"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="min-h-[42px] rounded-xl border border-white/10 bg-[#050816] px-3 text-xs text-slate-200 focus:border-cyan-400/50 focus:outline-none"
            >
              <option value="all">Any Availability</option>
              <option value="available">Available</option>
              <option value="limited">Limited Slots</option>
            </select>

            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max ₹ price"
              aria-label="Maximum price in INR"
              className="min-h-[42px] rounded-xl border border-white/10 bg-[#050816] px-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
            />

            <select
              aria-label="Sort listings"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="min-h-[42px] rounded-xl border border-white/10 bg-[#050816] px-3 text-xs text-slate-200 focus:border-cyan-400/50 focus:outline-none"
            >
              <option value="featured">Sort: Featured</option>
              <option value="trending">Sort: Trending</option>
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Results */}
        <div className="mt-8">
          {error && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <div className="mb-5 flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-mono-num">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {loading ? 'Loading listings...' : `${listings.length} result${listings.length === 1 ? '' : 's'}`}
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-cyan-300 hover:underline"
            >
              Reset filters
            </button>
          </div>

          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-80 animate-pulse rounded-2xl border border-white/10 bg-[#0b1024]"
                />
              ))}
            </div>
          ) : listings.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((listing) => (
                <ProductCard
                  key={listing.id}
                  listing={listing}
                  wishlisted={wishlistIds.has(listing.id)}
                  onToggleWishlist={(id) => void handleToggleWishlist(id)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#0b1024]/70 px-6 py-14 text-center">
              <p className="font-display text-lg font-semibold text-white">
                No published listings match these filters yet
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
                Try clearing filters, browsing another category, or submit your own original product
                for review in the Seller Dashboard.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-[42px] rounded-xl border border-white/15 px-5 text-xs font-semibold text-slate-200 hover:bg-white/10"
                >
                  Clear Filters
                </button>
                <Link
                  to="/shop/seller"
                  className="inline-flex min-h-[42px] items-center rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 text-xs font-semibold text-white hover:brightness-110"
                >
                  Create Listing
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </ShopShell>
  );
}
