import { useState } from "react";

type SafeImageProps = {
  src?: string | null;
  alt: string;
  className?: string;
};

export function SafeImage({ src, alt, className = "" }: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState("");
  if (!src || failedSrc === src) {
    return (
      <div className={`grid place-items-center bg-muted text-2xl text-muted-foreground ${className}`} role="img" aria-label={alt}>
        <span aria-hidden="true">🍽️</span>
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" className={className} onError={() => setFailedSrc(src)} />;
}
