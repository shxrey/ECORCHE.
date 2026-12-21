import { ImageResponse } from 'next/og';
import { CrestTile } from '@/lib/brand';

// Browser tab icon (favicon) as a PNG, generated at build time, for browsers
// without SVG favicons. Browsers that have them use icon2.svg, sharp at any size.
export const size = { width: 64, height: 64 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(<CrestTile size={size.width} scale={0.8} radius={14} />, size);
}
