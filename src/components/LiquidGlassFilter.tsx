import React, { useEffect, useState } from 'react';

/**
 * Generates a pure brightness-preserving Signed Distance Field (SDF) convex pill
 * rim displacement map. Unlike RGB screen-blend passes (which darken/gray out on
 * light backgrounds), a single precision rim displacement pass keeps white UI
 * crystal-clear while optically bending edges underneath the glass droplet.
 */
function buildCrystalRimMap(width = 180, height = 96): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(width, height);
  const data = img.data;

  const rx = width / 2;
  const ry = height / 2;
  const radius = ry;
  const halfStraight = Math.max(0, rx - radius);
  const bezel = 16; // crisp refractive rim only; center stays 100% crystal clear

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x - rx;
      const py = y - ry;
      const clampedX = Math.max(-halfStraight, Math.min(halfStraight, px));
      const dx = px - clampedX;
      const dy = py;
      const dist = Math.hypot(dx, dy);
      const signedDist = dist - radius;

      let r = 128;
      let g = 128;

      if (signedDist < 0) {
        const edgeDepth = -signedDist;
        if (edgeDepth < bezel) {
          const t = 1 - edgeDepth / bezel;
          const bend = Math.sin(t * Math.PI * 0.5) * t;
          const len = dist || 1;
          r = Math.max(0, Math.min(255, Math.round(128 - (dx / len) * bend * 95)));
          g = Math.max(0, Math.min(255, Math.round(128 - (dy / len) * bend * 95)));
        }
      }

      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

export const LiquidGlassFilter: React.FC = () => {
  const [mapUri, setMapUri] = useState('');

  useEffect(() => {
    setMapUri(buildCrystalRimMap(180, 96));
  }, []);

  if (!mapUri) return null;

  return (
    <svg
      width="0"
      height="0"
      style={{ position: 'fixed', pointerEvents: 'none' }}
      aria-hidden="true"
    >
      <defs>
        <filter
          id="liquid-glass-crystal"
          x="-5%"
          y="-5%"
          width="110%"
          height="110%"
          colorInterpolationFilters="sRGB"
        >
          <feImage href={mapUri} preserveAspectRatio="none" result="rimMap" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="rimMap"
            scale="14"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
};
