import { useState } from 'react';
import { SchoolCrest } from './SchoolCrest';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'eager' | 'lazy';
}

/**
 * Zero-Broken-Image wrapper: always uses referrerPolicy="no-referrer" and
 * displays a dignified forest-green architectural fallback if loading fails.
 */
export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel = 'Mishira Khatun Academy',
  loading = 'lazy',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#EFF4F0] to-[#DCE5DF] text-[#14532D] p-6 text-center"
      >
        <SchoolCrest className="w-12 h-12 opacity-80" />
        <span className="text-sm font-medium">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
