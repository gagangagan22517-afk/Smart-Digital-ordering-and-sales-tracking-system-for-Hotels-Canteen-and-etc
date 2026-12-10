import { useEffect, useState } from 'react';
import { Utensils } from 'lucide-react';
import { getDishVisualSpec } from '../lib/foodVisuals';

export default function DishImage({
  src,
  alt,
  itemId,
  category,
  className = '',
  imgClassName = '',
  hoverZoom = false,
}: {
  src?: string;
  alt: string;
  itemId?: string;
  category?: string;
  className?: string;
  imgClassName?: string;
  hoverZoom?: boolean;
}) {
  const spec = getDishVisualSpec(itemId, category);
  const resolvedSrc = src && src.trim() ? src : spec.fallbackImage;
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [resolvedSrc]);

  if (failed || !resolvedSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFEFEA] text-[#4D5156] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Utensils className="w-7 h-7 mb-2 opacity-50" strokeWidth={1.5} />
        <span className="font-serif text-sm text-[#111315] line-clamp-1">{alt}</span>
      </div>
    );
  }

  const isDefaultMultiCrop = resolvedSrc === spec.fallbackImage;

  return (
    <div className={`relative overflow-hidden bg-[#EFEFEA] gpu-layer ${className}`}>
      {!loaded && (
        <div
          className="absolute inset-0 bg-[#E7E6E0]"
          aria-hidden="true"
        />
      )}
      <div
        className={`w-full h-full will-change-transform transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          hoverZoom ? 'group-hover:scale-[1.05]' : ''
        }`}
      >
        <img
          src={resolvedSrc}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          style={
            isDefaultMultiCrop
              ? {
                  transform: `scale(${spec.baseScale}) translateZ(0)`,
                  transformOrigin: spec.origin,
                  filter: spec.filter,
                }
              : { transform: 'translateZ(0)' }
          }
          className={`w-full h-full object-cover transition-opacity duration-200 ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${imgClassName}`}
        />
      </div>
    </div>
  );
}
