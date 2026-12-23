import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import type { GalleryPhoto } from '../types';

interface GalleryViewProps {
  photos: GalleryPhoto[];
  babyName: string;
  onBack: () => void;
}

export function GalleryView({ photos, babyName, onBack }: GalleryViewProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
      if (e.key === 'ArrowRight') setSelectedIndex((i) => (i === null ? 0 : (i + 1) % photos.length));
      if (e.key === 'ArrowLeft')
        setSelectedIndex((i) => (i === null ? 0 : (i - 1 + photos.length) % photos.length));
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedIndex, photos.length]);

  const activePhoto = selectedIndex !== null ? photos[selectedIndex] : null;

  return (
    <>
      <section className="mx-auto max-w-5xl px-4 py-8 sm:py-12 animate-fade-up">
        <div className="mb-8 text-center">
          <button
            type="button"
            onClick={onBack}
            className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-cream px-4 py-1.5 text-xs font-medium text-ink-muted transition hover:text-ink hover:border-champagne cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>

          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-champagne-dark">
            Keepsake Gallery
          </p>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl font-medium text-ink">
            Little Moments of {babyName}
          </h1>
          <div className="ornament-divider mx-auto mt-4 max-w-xs">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
        </div>

        {photos.length === 0 ? (
          <div className="heirloom-card rounded-3xl px-6 py-16 text-center text-ink-muted">
            <p className="font-display text-2xl text-ink">No gallery photos yet</p>
            <p className="mt-2 text-sm">Add favorite photos in the Admin Studio to display them here.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-2">
            {photos.map((photo, idx) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className="group heirloom-card overflow-hidden rounded-2xl p-3 sm:p-4 text-left transition hover:-translate-y-1 hover:shadow-lg cursor-pointer"
              >
                <div className="relative overflow-hidden rounded-xl border border-border-warm/80 bg-parchment aspect-[4/5]">
                  <img
                    src={photo.src}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover blur-xl opacity-35"
                  />
                  <img
                    src={photo.src}
                    alt={photo.caption || `Gallery photo ${idx + 1}`}
                    className="relative z-[1] h-full w-full object-contain transition duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="mt-3.5 px-1 pb-1">
                  <p className="font-display text-2xl font-medium text-ink leading-snug">
                    {photo.caption || 'Sweet Memory'}
                  </p>
                  {photo.subcaption && (
                    <p className="mt-0.5 text-xs tracking-wide text-ink-muted">{photo.subcaption}</p>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Lightbox Modal — kept outside transformed section so fixed covers full viewport */}
      {activePhoto && selectedIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-sm"
          onClick={() => setSelectedIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.caption || 'Photo viewer'}
        >
          <div
            className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-cream p-3 sm:p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedIndex(null)}
              aria-label="Close photo"
              className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-cream/95 text-ink shadow-sm transition hover:bg-parchment cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="relative overflow-hidden rounded-xl bg-parchment">
              <img
                src={activePhoto.src}
                alt={activePhoto.caption}
                className="max-h-[65vh] w-full object-contain mx-auto"
              />
              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIndex((selectedIndex - 1 + photos.length) % photos.length)
                    }
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-cream/95 text-ink shadow-sm hover:bg-cream cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIndex((selectedIndex + 1) % photos.length)}
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-cream/95 text-ink shadow-sm hover:bg-cream cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 px-1">
              <div>
                <p className="font-display text-2xl font-medium text-ink">
                  {activePhoto.caption}
                </p>
                {activePhoto.subcaption && (
                  <p className="text-xs sm:text-sm text-ink-muted">{activePhoto.subcaption}</p>
                )}
              </div>
              <span className="text-xs text-ink-muted">
                {selectedIndex + 1} / {photos.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
