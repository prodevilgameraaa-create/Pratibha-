import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Heart, Package } from 'lucide-react';
import {
  AVAILABILITY_LABELS,
  PRODUCT_TYPE_LABELS,
  formatMarketplacePrice,
} from '../../lib/marketplaceRules.ts';
import type { MarketplaceListingPublic } from '../../types/marketplace.ts';
import { getCategoryArtwork, getCategoryGradient } from './shopAssets.ts';

export function ProductCard({
  listing,
  wishlisted = false,
  onToggleWishlist,
}: {
  listing: MarketplaceListingPublic;
  wishlisted?: boolean;
  onToggleWishlist?: (listingId: string) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const coverUrl =
    !imageFailed && listing.previewImages.length > 0
      ? listing.previewImages[0]
      : !imageFailed
        ? getCategoryArtwork(listing.categorySlug)
        : null;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b1024] transition-transform duration-200 hover:-translate-y-0.5 hover:border-cyan-400/35">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#080d1f]">
        <Link to={`/shop/product/${listing.slug}`} className="block h-full w-full">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={listing.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${getCategoryGradient(listing.categorySlug)} p-6 text-center`}
            >
              <Package className="h-8 w-8 text-cyan-300/70" />
              <span className="mt-2 line-clamp-2 text-xs font-medium text-slate-300">
                {listing.title}
              </span>
            </div>
          )}
        </Link>

        {onToggleWishlist && (
          <button
            type="button"
            onClick={() => onToggleWishlist(listing.id)}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            className={`absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-sm transition-colors ${
              wishlisted
                ? 'border-violet-400/60 bg-violet-600/80 text-white'
                : 'border-white/15 bg-[#050816]/75 text-slate-200 hover:border-cyan-400/50 hover:text-white'
            }`}
          >
            <Heart className={`h-4 w-4 ${wishlisted ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="truncate text-xs text-slate-400">
          {listing.categoryName}
          <span aria-hidden="true" className="mx-1.5 text-slate-600">
            ·
          </span>
          {PRODUCT_TYPE_LABELS[listing.productType]}
        </p>

        <h3 className="mt-2 line-clamp-2 font-display text-base font-semibold leading-snug text-white group-hover:text-cyan-200">
          <Link to={`/shop/product/${listing.slug}`}>{listing.title}</Link>
        </h3>

        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-400">
          <span>by</span>
          <Link
            to={`/shop/creator/${listing.creator.handle}`}
            className="inline-flex min-w-0 items-center gap-1 truncate font-medium text-slate-300 hover:text-cyan-300"
          >
            <span className="truncate">{listing.creator.displayName}</span>
            {listing.creator.isVerified && (
              <BadgeCheck
                className="h-3.5 w-3.5 shrink-0 text-cyan-400"
                aria-label="Verified creator"
              />
            )}
          </Link>
        </p>

        <div className="mt-auto flex items-baseline justify-between gap-3 border-t border-white/10 pt-3.5 mt-4">
          <span className="font-mono-num text-[15px] font-semibold text-white">
            {formatMarketplacePrice(listing.priceInr)}
          </span>
          <span className="text-xs text-slate-400">
            {AVAILABILITY_LABELS[listing.availabilityStatus]}
          </span>
        </div>
      </div>
    </article>
  );
}
