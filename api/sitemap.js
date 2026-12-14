// Live sitemap for Google: main pages + every active product. Served at /sitemap.xml (see vercel.json).
import { env } from './_lib.js';
const SB_URL = env('SUPABASE_URL') || 'https://ajuvjnlvlefvkeygrhjr.supabase.co';
const SB_KEY = env('SUPABASE_ANON_KEY') || 'sb_publishable_aEJ2dGYd5kgn7yq1B_NI6Q_GIxxMdLJ';
const SITE = 'https://shopwithonyx.vercel.app';
const PAGES = [['/', '1.0', 'daily'], ['/shop', '0.9', 'daily'], ['/books', '0.8', 'weekly'], ['/consultation', '0.8', 'weekly'], ['/word', '0.7', 'daily'], ['/services', '0.7', 'monthly'], ['/start-project', '0.6', 'monthly'], ['/about', '0.6', 'monthly'], ['/contact', '0.6', 'monthly'], ['/track', '0.4', 'monthly'], ['/terms', '0.3', 'yearly'], ['/privacy', '0.3', 'yearly']];
const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
export default async function handler(req, res) {
  let prods = [];
  try { prods = await fetch(`${SB_URL}/rest/v1/products?select=slug,name,created_at,images:product_images(url,sort)&status=eq.active&order=created_at.desc`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } }).then(r => r.ok ? r.json() : []); } catch {}
  const today = new Date().toISOString().slice(0, 10);
  const urls = PAGES.map(([p, pr, f]) => `<url><loc>${SITE}${p}</loc><lastmod>${today}</lastmod><changefreq>${f}</changefreq><priority>${pr}</priority></url>`)
    .concat(prods.map(p => {
      const img = (p.images || []).sort((a, b) => a.sort - b.sort)[0];
      const src = img ? (img.url.startsWith('http') ? img.url : SITE + img.url) : '';
      return `<url><loc>${SITE}/product?p=${x(encodeURIComponent(p.slug))}</loc><lastmod>${String(p.created_at).slice(0, 10)}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority>${src ? `<image:image><image:loc>${x(src)}</image:loc><image:title>${x(p.name)}</image:title></image:image>` : ''}</url>`;
    }));
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>`);
}
