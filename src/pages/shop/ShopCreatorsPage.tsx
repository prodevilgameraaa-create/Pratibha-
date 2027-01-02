import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BadgeCheck, ExternalLink, ShieldAlert } from 'lucide-react';
import { ProductCard } from '../../components/shop/ProductCard.tsx';
import { ShopShell } from '../../components/shop/ShopShell.tsx';
import { sanitizeMarketplaceUrl } from '../../lib/marketplaceRules.ts';
import {
  fetchPublicCreatorProfile,
  fetchPublicCreators,
} from '../../services/marketplaceClient.ts';
import type { CreatorProfilePublic, MarketplaceListingPublic } from '../../types/marketplace.ts';

export default function ShopCreatorsPage() {
  const { handle } = useParams<{ handle?: string }>();
  const [creators, setCreators] = useState<CreatorProfilePublic[]>([]);
  const [creator, setCreator] = useState<CreatorProfilePublic | null>(null);
  const [listings, setListings] = useState<MarketplaceListingPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    if (handle) {
      fetchPublicCreatorProfile(handle)
        .then((res) => {
          if (!active) return;
          setCreator(res.creator);
          setListings(res.listings);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : 'Creator not found.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      fetchPublicCreators()
        .then((res) => {
          if (active) setCreators(res);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : 'Unable to load creators.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }
    return () => {
      active = false;
    };
  }, [handle]);

  if (handle) {
    return (
      <ShopShell>
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <Link to="/shop/creators" className="text-xs font-medium text-cyan-300 hover:underline">
            ← All Creators
          </Link>

          {loading ? (
            <div className="mt-6 h-48 animate-pulse rounded-2xl border border-white/10 bg-[#0b1024]" />
          ) : !creator ? (
            <div className="mt-6 rounded-2xl border border-white/10 bg-[#0b1024] p-10 text-center">
              <p className="font-display text-lg font-semibold text-white">Creator not found</p>
              <p className="mt-1 text-sm text-slate-400">{error}</p>
            </div>
          ) : (
            <div className="mt-6 space-y-12">
              <section className="rounded-3xl border border-white/10 bg-[#0b1024] p-6 sm:p-10">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                  {creator.avatarUrl ? (
                    <img
                      src={creator.avatarUrl}
                      alt={creator.displayName}
                      referrerPolicy="no-referrer"
                      className="h-24 w-24 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600/40 to-cyan-500/30 font-display text-2xl font-bold text-white">
                      {creator.displayName.slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="font-display text-3xl font-bold text-white">
                        {creator.displayName}
                      </h1>
                      {creator.isVerified && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300">
                          <BadgeCheck className="h-4 w-4" />
                          Verified
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-400">
                      @{creator.handle}
                      <span aria-hidden="true" className="mx-2 text-slate-600">
                        ·
                      </span>
                      <span className="font-mono-num">
                        {creator.publishedListingsCount}{' '}
                        {creator.publishedListingsCount === 1
                          ? 'published listing'
                          : 'published listings'}
                      </span>
                    </p>

                    {creator.bio && (
                      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300">
                        {creator.bio}
                      </p>
                    )}

                    {creator.skills.length > 0 && (
                      <p className="mt-4 text-xs text-slate-300">
                        <span className="text-slate-500">Skills:</span>{' '}
                        {creator.skills.join(' · ')}
                      </p>
                    )}

                    {creator.ageGroup === 'under_18_with_guardian' && (
                      <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-amber-200">
                        <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
                        <span>
                          Young creator profile participating with guardian involvement.
                        </span>
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {creator.portfolioProjects.length > 0 && (
                <section>
                  <h2 className="font-display text-2xl font-bold text-white">Portfolio Projects</h2>
                  <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {creator.portfolioProjects.map((proj, idx) => {
                      const safeUrl = proj.url ? sanitizeMarketplaceUrl(proj.url, false) : null;
                      return (
                        <div
                          key={`${proj.title}-${idx}`}
                          className="rounded-2xl border border-white/10 bg-[#0b1024] p-5"
                        >
                          <h3 className="font-display text-base font-semibold text-white">
                            {proj.title}
                          </h3>
                          {proj.description && (
                            <p className="mt-2 text-xs leading-relaxed text-slate-400">
                              {proj.description}
                            </p>
                          )}
                          {safeUrl && (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:underline"
                            >
                              <span>View project</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              <section>
                <h2 className="font-display text-2xl font-bold text-white">Published Listings</h2>
                {listings.length > 0 ? (
                  <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {listings.map((listing) => (
                      <ProductCard key={listing.id} listing={listing} />
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-slate-400">
                    This creator has no published listings right now.
                  </p>
                )}
              </section>
            </div>
          )}
        </div>
      </ShopShell>
    );
  }

  return (
    <ShopShell>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-8">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Creators
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Independent creators building digital products and services on PRATIBHA Shop.
            </p>
          </div>
          <Link
            to="/shop/seller"
            className="inline-flex min-h-[42px] items-center rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 text-xs font-semibold text-white hover:brightness-110"
          >
            Create Your Profile
          </Link>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-2xl border border-white/10 bg-[#0b1024]"
              />
            ))}
          </div>
        ) : creators.length > 0 ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {creators.map((c) => (
              <Link
                key={c.userId}
                to={`/shop/creator/${c.handle}`}
                className="group rounded-2xl border border-white/10 bg-[#0b1024] p-5 transition-transform duration-200 hover:-translate-y-0.5 hover:border-cyan-400/40"
              >
                <div className="flex items-center gap-3.5">
                  {c.avatarUrl ? (
                    <img
                      src={c.avatarUrl}
                      alt={c.displayName}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600/40 to-cyan-500/30 font-display text-base font-bold text-white">
                      {c.displayName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-display text-base font-semibold text-white group-hover:text-cyan-200">
                      <span className="truncate">{c.displayName}</span>
                      {c.isVerified && (
                        <BadgeCheck className="h-4 w-4 shrink-0 text-cyan-400" />
                      )}
                    </p>
                    <p className="text-xs text-slate-400">
                      @{c.handle}
                      <span aria-hidden="true" className="mx-1.5 text-slate-600">
                        ·
                      </span>
                      <span className="font-mono-num">{c.publishedListingsCount} listings</span>
                    </p>
                  </div>
                </div>
                {c.bio && (
                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-400">{c.bio}</p>
                )}
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-white/10 bg-[#0b1024]/70 px-6 py-12 text-center">
            <p className="font-display text-lg font-semibold text-white">
              No creator profiles published yet
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
              Launch your creator profile to showcase skills, portfolio projects, and original digital
              products on PRATIBHA Shop.
            </p>
          </div>
        )}
      </div>
    </ShopShell>
  );
}
