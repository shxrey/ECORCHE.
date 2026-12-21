import { ImageResponse } from 'next/og';
import { CrestTile } from '@/lib/brand';

// Home-screen icon for iPhone/iPad ("Add to Home Screen"). Square: iOS rounds the corners itself.
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(<CrestTile size={size.width} scale={0.72} />, size);
}
