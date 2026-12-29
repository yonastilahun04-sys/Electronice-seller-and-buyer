import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';

interface SafeImageProps {
  src: string | undefined | null;
  alt: string;
  className?: string;
}

export function SafeImage({ src, alt, className = 'w-full h-full object-cover' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className="w-full h-full bg-slate-100 flex flex-col items-center justify-center text-slate-400 p-4 text-center"
        role="img"
        aria-label={alt}
      >
        <Package className="w-7 h-7 stroke-[1.5] mb-2" />
        <span className="text-xs font-medium text-slate-500 line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

interface AuthenticatedReceiptImageProps {
  filename: string;
  token: string | null;
  alt: string;
}

export function AuthenticatedReceiptImage({ filename, token, alt }: AuthenticatedReceiptImageProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    if (!filename || !token) {
      setError('Authentication required to view receipt.');
      return undefined;
    }

    setError(null);
    setObjectUrl(null);

    fetch(`/api/uploads/receipts/${encodeURIComponent(filename)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Unable to load payment receipt.');
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load payment receipt.');
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [filename, token]);

  if (error) {
    return (
      <div className="w-full h-56 bg-slate-100 border border-slate-200 rounded-lg flex items-center justify-center text-sm text-slate-500 px-4 text-center">
        {error}
      </div>
    );
  }

  if (!objectUrl) {
    return (
      <div className="w-full h-56 bg-slate-100 border border-slate-200 rounded-lg flex items-center justify-center text-sm text-slate-500">
        Loading receipt image...
      </div>
    );
  }

  return (
    <img
      src={objectUrl}
      alt={alt}
      className="w-full max-h-[420px] object-contain rounded-lg border border-slate-200 bg-slate-50"
    />
  );
}
