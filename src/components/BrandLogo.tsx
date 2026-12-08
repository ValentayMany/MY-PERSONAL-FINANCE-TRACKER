import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'w-9 h-9',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={`${SIZE_CLASSES[size]} shrink-0 rounded-xl shadow-xs`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="brand-logo-bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#brand-logo-bg)" />
      <path
        d="M14 23.5h31a5 5 0 0 1 5 5V31h-9a7 7 0 0 0 0 14h9v2.5a5 5 0 0 1-5 5H14a5 5 0 0 1-5-5v-19a5 5 0 0 1 5-5Z"
        fill="white"
      />
      <path d="M42 31h12v14H42a7 7 0 0 1 0-14Z" fill="#DBEAFE" />
      <circle cx="45" cy="38" r="2" fill="#2563EB" />
      <circle cx="44" cy="20" r="8" fill="#FDE047" />
      <path d="M44 16.8v6.4M41.4 20h5.2" stroke="#0F172A" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
};
