import { useMemo, useState } from "react";

function buildPlaceholder(title = "Food", subtitle = "Preview", accent = "#d86034") {
  const safeTitle = encodeURIComponent(title);
  const safeSubtitle = encodeURIComponent(subtitle);
  const safeAccent = encodeURIComponent(accent);

  return `data:image/svg+xml;charset=UTF-8,
  <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 560'>
    <defs>
      <linearGradient id='bg' x1='0' y1='0' x2='1' y2='1'>
        <stop offset='0%' stop-color='${safeAccent}' />
        <stop offset='100%' stop-color='%23f2b36d' />
      </linearGradient>
    </defs>
    <rect width='800' height='560' rx='36' fill='url(%23bg)' />
    <circle cx='650' cy='120' r='90' fill='rgba(255,255,255,0.18)' />
    <circle cx='120' cy='430' r='120' fill='rgba(255,255,255,0.12)' />
    <text x='64' y='250' font-size='52' font-family='Arial, sans-serif' font-weight='700' fill='white'>${safeTitle}</text>
    <text x='64' y='310' font-size='24' font-family='Arial, sans-serif' fill='rgba(255,255,255,0.88)'>${safeSubtitle}</text>
    <text x='64' y='470' font-size='18' font-family='Arial, sans-serif' fill='rgba(255,255,255,0.72)'>Local demo image fallback</text>
  </svg>`;
}

export function SmartImage({ src, alt, title, subtitle, className }) {
  const [failed, setFailed] = useState(false);

  const placeholder = useMemo(
    () => buildPlaceholder(title || alt, subtitle || "Image preview"),
    [title, subtitle, alt]
  );

  return (
    <img
      className={className}
      src={!failed && src ? src : placeholder}
      alt={alt}
      onError={() => setFailed(true)}
    />
  );
}
