export function ScribbleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="22" fill="#eef2ff" />
      <path
        d="M14 30c3-8 6-13 9-13 2 0 2 3 0 6-2 4-5 7-3 9 2 2 6-1 9-5 2-3 4-4 5-3"
        stroke="#4f46e5"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M30 12l5 1-1 5-9 9-5-1 1-5 9-9z"
        fill="#fbbf24"
        stroke="#92400e"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="31" r="2" fill="#ef4444" />
    </svg>
  );
}
