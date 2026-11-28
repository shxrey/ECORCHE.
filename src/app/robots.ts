import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

// /robots.txt: let search engines index the long page, Program and Learn;
// skip the private pages (a lifter's own Train, Week and You).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/train', '/week', '/you', '/account', '/auth/'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
