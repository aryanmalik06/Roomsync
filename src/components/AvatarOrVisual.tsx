import React, { useState } from 'react';
import { Home } from 'lucide-react';

interface AvatarProps {
  src?: string | null;
  name: string;
  className?: string;
}

const PALETTES = [
  'bg-[#0F1E36] text-white',
  'bg-[#0F766E] text-white',
  'bg-[#1E3A5F] text-white',
  'bg-[#115E59] text-white',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const ProfileAvatar: React.FC<AvatarProps> = ({
  src,
  name,
  className = 'w-12 h-12 rounded-xl text-sm',
}) => {
  const [failed, setFailed] = useState(false);
  const colorIdx =
    name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % PALETTES.length;

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`object-cover bg-slate-100 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`flex items-center justify-center font-display font-semibold tracking-tight shrink-0 ${PALETTES[colorIdx]} ${className}`}
    >
      {getInitials(name)}
    </div>
  );
};

interface ListingImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export const ListingImage: React.FC<ListingImageProps> = ({
  src,
  alt,
  className = 'w-full h-56 object-cover',
}) => {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`bg-slate-100 ${className}`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-teal-50/40 text-slate-400 p-6 text-center ${className}`}
    >
      <Home className="w-8 h-8 text-slate-300 mb-2" />
      <span className="text-xs font-medium text-slate-500 max-w-[200px] truncate">
        {alt}
      </span>
    </div>
  );
};
