import type { MetadataRoute } from 'next';
import { LEARN_TOPICS } from '@/content/learn';
import { SITE_URL } from '@/lib/site';

// /sitemap.xml: the public pages search engines should know about. Train,
// Week and You are a lifter's own (signed in), so they're left out.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'monthly', priority: 1 },
    { url: `${SITE_URL}/program`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/learn`, changeFrequency: 'monthly', priority: 0.7 },
    ...LEARN_TOPICS.map((topic) => ({ url: `${SITE_URL}/learn/${topic.slug}`, changeFrequency: 'monthly' as const, priority: 0.6 })),
    { url: `${SITE_URL}/login`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${SITE_URL}/terms`, changeFrequency: 'yearly', priority: 0.2 },
  ];
}
