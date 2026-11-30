import { useState } from 'react';
import { Utensils } from 'lucide-react';

interface MealImageProps {
  src?: string;
  alt: string;
  className?: string;
}

export function MealImage({ src, alt, className = '' }: MealImageProps) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-800/80 to-zinc-900 text-zinc-500 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Utensils className="w-7 h-7 mb-1.5 text-zinc-500" aria-hidden="true" />
        <span className="text-xs text-zinc-500 px-3 text-center line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`object-cover ${className}`}
    />
  );
}
