import express from 'express';
import { MongoClient } from 'mongodb';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

const DEFAULT_SETTINGS = {
  id: 'store-settings',
  brandName: 'Victor Skill Hub | Store',
  tagline: 'Your Digital Store for Premium Tools & Resources',
  whatsappNumber: '03314049113',
  whatsappChannelUrl: 'https://whatsapp.com/channel/0029Vb9ZQb6IN9iieuTpc90r',
  currencyDefault: 'PKR',
  pkrPerUsdRate: 278,
  heroTitle: 'Curated digital tools for creators and builders.',
  heroSubtitle: 'Direct WhatsApp ordering for AI tools, premium subscriptions, courses, ebooks, editing packs, and presets.',
  heroImageUrl: '',
  channelPopupHeading: 'Join Our WhatsApp Channel',
  channelPopupDescription: 'Get the latest AI tools, premium subscriptions, courses, digital resources and exclusive updates.',
  channelPopupButtonLabel: 'Join WhatsApp Channel',
  supportEmail: 'victorskillhubstore@gmail.com',
  footerNote: 'USD prices are calculated using the store-configured exchange rate. Orders are confirmed directly via WhatsApp.',
  updatedAt: new Date().toISOString()
};

const DEFAULT_CATEGORIES = [
  { id: 'cat-ai-tools', name: 'AI Tools', slug: 'ai-tools', description: 'Prompt libraries, automation workflows, and AI workspace utilities.', imageUrl: '', sortOrder: 1 },
  { id: 'cat-apps-subs', name: 'Apps & Premium Subscriptions', slug: 'apps-premium-subscriptions', description: 'Creative, productivity, and cloud utility plans with direct setup guidance.', imageUrl: '', sortOrder: 2 },
  { id: 'cat-courses', name: 'Courses', slug: 'courses', description: 'Structured training covering editing, design systems, and freelancing.', imageUrl: '', sortOrder: 3 },
  { id: 'cat-ebooks', name: 'Ebooks & PDFs', slug: 'ebooks-pdfs', description: 'Concise digital playbooks, SOP checklists, and reference guides.', imageUrl: '', sortOrder: 4 },
  { id: 'cat-editing', name: 'Editing Materials', slug: 'editing-materials', description: 'Motion transitions, sound effects, overlays, and video templates.', imageUrl: '', sortOrder: 5 },
  { id: 'cat-presets', name: 'Presets & Resources', slug: 'presets-resources', description: 'LUT collections, Lightroom profiles, and reusable creator design kits.', imageUrl: '', sortOrder: 6 }
];

const DEFAULT_PRODUCTS = [
  {
    id: 'prod-ai-prompt-vault',
    slug: 'ai-creator-prompt-workflow-vault',
    name: 'AI Creator Prompt & Workflow Vault',
    category: 'AI Tools',
    pricePkr: 1500,
    originalPricePkr: 2400,
    shortDescription: 'Over 450 structured prompts for research, copywriting, coding, and visual direction.',
    description: 'A cleanly indexed workspace containing tested prompt frameworks for content planning, scriptwriting, code review, client proposals, and product ideation.',
    imageUrl: '',
    features: ['450+ categorized prompt templates', 'Copy-ready freelance workflows', 'Offline PDF edition included'],
    deliveryNote: 'Sample editable product — delivered via link after WhatsApp confirmation.',
    availability: 'in_stock',
    featured: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'prod-creative-suite-plan',
    slug: 'design-workspace-pro-subscription',
    name: 'Design Workspace Pro Access (Monthly)',
    category: 'Apps & Premium Subscriptions',
    pricePkr: 1200,
    originalPricePkr: 1800,
    shortDescription: 'Monthly creative design subscription for social graphics, pitch decks, and brand kits.',
    description: 'Ideal for freelancers and social media managers needing dependable design templates, background removal, and team brand assets. Contact us on WhatsApp to confirm active slots.',
    imageUrl: '',
    features: ['30-day access period', 'Brand kit features enabled', 'Guided setup on WhatsApp'],
    deliveryNote: 'Sample editable product — availability confirmed manually via WhatsApp.',
    availability: 'in_stock',
    featured: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'prod-video-editing-course',
    slug: 'short-form-video-editing-bootcamp',
    name: 'Short-Form Video Editing Bootcamp',
    category: 'Courses',
    pricePkr: 3500,
    originalPricePkr: 5000,
    shortDescription: 'Step-by-step course covering pacing, kinetic captions, sound design, and client delivery.',
    description: 'Practical video lessons built for editors creating reels, shorts, and creator documentaries. Includes raw practice footage and export checklists.',
    imageUrl: '',
    features: ['18 focused HD video modules', 'Practice clips and templates', 'Self-paced file access'],
    deliveryNote: 'Sample editable product — cloud folder link sent after WhatsApp confirmation.',
    availability: 'in_stock',
    featured: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'prod-digital-freelance-playbook',
    slug: 'client-acquisition-playbook-pdf',
    name: 'Digital Product & Client Playbook (PDF)',
    category: 'Ebooks & PDFs',
    pricePkr: 950,
    originalPricePkr: 1500,
    shortDescription: 'A 112-page practical guide to pricing services, writing proposals, and retaining clients.',
    description: 'A focused illustrated PDF covering portfolio positioning, discovery call outlines, WhatsApp closing scripts, and milestone agreements.',
    imageUrl: '',
    features: ['112 mobile-readable PDF pages', 'Proposal checklists', 'Pricing worksheet included'],
    deliveryNote: 'Sample editable product — downloadable PDF edition.',
    availability: 'in_stock',
    featured: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'prod-creator-sfx-bundle',
    slug: 'cinema-transitions-sfx-editing-pack',
    name: 'Cinema Transitions & SFX Editing Pack',
    category: 'Editing Materials',
    pricePkr: 2200,
    originalPricePkr: 3200,
    shortDescription: 'Whooshes, risers, film burns, and seamless transitions for video editors.',
    description: 'A production library built for Premiere Pro, CapCut Desktop, DaVinci Resolve, and Final Cut workflows.',
    imageUrl: '',
    features: ['180 mastered WAV sound effects', '65 overlays and textures', 'Commercial project friendly'],
    deliveryNote: 'Sample editable product — high-speed link shared via WhatsApp.',
    availability: 'in_stock',
    featured: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'prod-editorial-lut-presets',
    slug: 'monochrome-editorial-lut-preset-kit',
    name: 'Editorial LUT & Lightroom Preset Kit',
    category: 'Presets & Resources',
    pricePkr: 1800,
    originalPricePkr: 2600,
    shortDescription: '24 calibrated color grades for portraits, product shots, and talking-head videos.',
    description: 'Balanced .CUBE video LUTs and DNG/XMP Lightroom presets crafted for clean skin tones and deep neutral shadows.',
    imageUrl: '',
    features: ['12 .CUBE video LUTs', '12 Lightroom presets', 'Exposure-matching PDF guide'],
    deliveryNote: 'Sample editable product — editable from the Admin Dashboard.',
    availability: 'in_stock',
    featured: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

const DEFAULT_ANNOUNCEMENTS = [
  {
    id: 'ann-banner-1',
    title: 'Direct WhatsApp Ordering',
    message: 'Browse products and tap Buy Now to message 03314049113 directly — no account required.',
    ctaLabel: 'Join Channel',
    ctaUrl: 'https://whatsapp.com/channel/0029Vb9ZQb6IN9iieuTpc90r',
    placement: 'banner',
    active: true,
    sortOrder: 1,
    createdAt: new Date().toISOString()
  },
  {
    id: 'ann-popup-1',
    title: 'Bundle Offer for Creators',
    message: 'Ask on WhatsApp about combining any course with Editing Materials or Presets for a custom bundle quote.',
    ctaLabel: 'Explore Catalog',
    ctaUrl: '#catalog',
    placement: 'popup',
    active: true,
    sortOrder: 1,
    createdAt: new Date().toISOString()
  }
];

async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri || !uri.trim()) {
    throw new Error('Missing MONGODB_URI environment variable.');
  }
  const dbName = (process.env.MONGODB_DB || 'victor_skill_hub').trim();
  if (!globalThis.__vshMongoClientPromise) {
    const client = new MongoClient(uri.trim(), {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 6000
    });
    globalThis.__vshMongoClientPromise = client.connect();
  }
  const client = await globalThis.__vshMongoClientPromise;
  const db = client.db(dbName);
  if (!globalThis.__vshSeeded) {
    globalThis.__vshSeeded = true;
    const [sc, cc, pc, ac] = await Promise.all([
      db.collection('settings').countDocuments({ id: 'store-settings' }),
      db.collection('categories').countDocuments(),
      db.collection('products').countDocuments(),
      db.collection('announcements').countDocuments()
    ]);
    if (sc === 0) await db.collection('settings').insertOne({ ...DEFAULT_SETTINGS });
    if (cc === 0) await db.collection('categories').insertMany(DEFAULT_CATEGORIES.map((x) => ({ ...x })));
    if (pc === 0) await db.collection('products').insertMany(DEFAULT_PRODUCTS.map((x) => ({ ...x })));
    if (ac === 0) await db.collection('announcements').insertMany(DEFAULT_ANNOUNCEMENTS.map((x) => ({ ...x })));
  }
  return db;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeJsonForScript(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function stripId(doc) {
  if (!doc) return doc;
  const { _id, ...rest } = doc;
  return rest;
}

async function loadStorefront() {
  const db = await getDb();
  const [settingsDoc, categoriesDocs, productsDocs, announcementsDocs] = await Promise.all([
    db.collection('settings').findOne({ id: 'store-settings' }),
    db.collection('categories').find({}).sort({ sortOrder: 1 }).toArray(),
    db.collection('products').find({}).sort({ createdAt: -1 }).toArray(),
    db.collection('announcements').find({ active: true }).sort({ sortOrder: 1 }).toArray()
  ]);
  const settings = settingsDoc ? { ...DEFAULT_SETTINGS, ...stripId(settingsDoc) } : { ...DEFAULT_SETTINGS };
  return {
    settings,
    categories: categoriesDocs.map(stripId),
    products: productsDocs.map(stripId),
    announcements: announcementsDocs.map(stripId)
  };
}

app.get('/api/health', async (_req, res) => {
  try {
    await getDb();
    res.json({ ok: true, database: 'connected' });
  } catch (err) {
    res.status(503).json({ ok: false, error: 'Database unavailable' });
  }
});

app.get('/api/storefront', async (_req, res) => {
  try {
    const data = await loadStorefront();
    res.json(data);
  } catch (err) {
    console.error('Storefront API error:', err.message);
    res.status(500).json({ error: 'Unable to load storefront data.' });
  }
});

app.get('/api/products', async (req, res) => {
  try {
    const db = await getDb();
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const docs = await db.collection('products').find({}).sort({ createdAt: -1 }).toArray();
    const filtered = docs.map(stripId).filter((p) => {
      if (category && category !== 'all' && p.category !== category) return false;
      if (q) {
        const hay = (p.name + ' ' + p.category + ' ' + p.shortDescription + ' ' + p.description).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    res.json(filtered);
  } catch (err) {
    console.error('Products API error:', err.message);
    res.status(500).json({ error: 'Unable to load products.' });
  }
});

app.get('/api/products/:slugOrId', async (req, res) => {
  try {
    const db = await getDb();
    const key = String(req.params.slugOrId || '').trim();
    const doc = await db.collection('products').findOne({ $or: [{ slug: key }, { id: key }] });
    if (!doc) return res.status(404).json({ error: 'Product not found.' });
    res.json(stripId(doc));
  } catch (err) {
    console.error('Product detail error:', err.message);
    res.status(500).json({ error: 'Unable to load product.' });
  }
});

app.get('/api/categories', async (_req, res) => {
  try {
    const db = await getDb();
    const docs = await db.collection('categories').find({}).sort({ sortOrder: 1 }).toArray();
    res.json(docs.map(stripId));
  } catch (err) {
    res.status(500).json({ error: 'Unable to load categories.' });
  }
});

app.get('/api/announcements', async (_req, res) => {
  try {
    const db = await getDb();
    const docs = await db.collection('announcements').find({ active: true }).sort({ sortOrder: 1 }).toArray();
    res.json(docs.map(stripId));
  } catch (err) {
    res.status(500).json({ error: 'Unable to load announcements.' });
  }
});

app.get('/api/settings', async (_req, res) => {
  try {
    const db = await getDb();
    const doc = await db.collection('settings').findOne({ id: 'store-settings' });
    res.json(doc ? { ...DEFAULT_SETTINGS, ...stripId(doc) } : { ...DEFAULT_SETTINGS });
  } catch (err) {
    res.status(500).json({ error: 'Unable to load settings.' });
  }
});

function renderStorefrontHtml(initialData) {
  const brand = escapeHtml(initialData.settings.brandName || 'Victor Skill Hub | Store');
  const tagline = escapeHtml(initialData.settings.tagline || '');
  const payload = sanitizeJsonForScript(initialData);

  return '<!doctype html>\n' +
'<html lang="en">\n' +
'<head>\n' +
'  <meta charset="utf-8" />\n' +
'  <meta name="viewport" content="width=device-width,initial-scale=1" />\n' +
'  <title>' + brand + ' — ' + tagline + '</title>\n' +
'  <meta name="description" content="' + tagline + '" />\n' +
'  <link rel="preconnect" href="https://fonts.googleapis.com" />\n' +
'  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />\n' +
'  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />\n' +
'  <style>\n' +
'    :root{--bg:#fff;--ink:#09090b;--muted:#52525b;--line:#e4e4e7;--surface:#fafafa;--purple:#6d28d9;--purple-dark:#5b21b6;--purple-soft:#f5f3ff;}\n' +
'    *{box-sizing:border-box}\n' +
'    body{margin:0;background:var(--bg);color:var(--ink);font-family:"Plus Jakarta Sans",system-ui,sans-serif;line-height:1.5}\n' +
'    h1,h2,h3,h4{font-family:"Outfit",system-ui,sans-serif;margin:0;text-wrap:balance}\n' +
'    a{color:inherit;text-decoration:none}\n' +
'    button,input{font-family:inherit}\n' +
'    .container{max-width:1200px;margin:0 auto;padding:0 20px}\n' +
'    .banner{background:#09090b;color:#fff;font-size:12px;padding:8px 16px;text-align:center;display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap}\n' +
'    .banner a{color:#c4b5fd;text-decoration:underline;font-weight:600}\n' +
'    .header{position:sticky;top:0;z-index:30;background:rgba(255,255,255,.94);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}\n' +
'    .header-inner{display:flex;align-items:center;justify-content:space-between;gap:24px;height:68px}\n' +
'    .brand{font-family:"Outfit",sans-serif;font-weight:700;font-size:18px;letter-spacing:-.02em;white-space:nowrap}\n' +
'    .nav{display:flex;gap:24px;font-size:14px;color:var(--muted);font-weight:500}\n' +
'    .nav a:hover{color:var(--ink)}\n' +
'    .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 18px;border-radius:8px;border:1px solid transparent;font-weight:600;font-size:14px;cursor:pointer;transition:transform .16s ease,background .16s ease}\n' +
'    .btn:active{transform:scale(.98)}\n' +
'    .btn-primary{background:var(--purple);color:#fff}\n' +
'    .btn-primary:hover{background:var(--purple-dark)}\n' +
'    .btn-dark{background:#09090b;color:#fff}\n' +
'    .btn-dark:hover{background:#27272a}\n' +
'    .btn-outline{background:#fff;border-color:var(--line);color:var(--ink)}\n' +
'    .btn-outline:hover{background:var(--surface)}\n' +
'    .hero{padding:56px 0 48px;border-bottom:1px solid var(--line);background:linear-gradient(180deg,#09090b 0%,#14101f 100%);color:#fff}\n' +
'    .hero-grid{display:grid;grid-template-columns:1.15fr .85fr;gap:40px;align-items:center}\n' +
'    .hero-kicker{font-size:13px;color:#c4b5fd;font-weight:600;margin-bottom:12px}\n' +
'    .hero h1{font-size:clamp(2.2rem,4.5vw,3.6rem);line-height:1.05;letter-spacing:-.03em}\n' +
'    .hero p{color:#d4d4d8;font-size:16px;max-width:56ch;margin:18px 0 28px}\n' +
'    .hero-actions{display:flex;flex-wrap:wrap;gap:12px;align-items:center}\n' +
'    .hero-card{border:1px solid rgba(255,255,255,.12);border-radius:16px;overflow:hidden;background:#18181b;aspect-ratio:16/10;display:flex;align-items:center;justify-content:center}\n' +
'    .hero-card img{width:100%;height:100%;object-fit:cover}\n' +
'    .hero-placeholder{padding:36px;text-align:left;width:100%;height:100%;display:flex;flex-direction:column;justify-content:space-between;background:radial-gradient(circle at 85% 20%,rgba(124,58,237,.35),transparent 55%),#121218}\n' +
'    .section{padding:56px 0}\n' +
'    .toolbar{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-bottom:24px}\n' +
'    .search{flex:1;min-width:240px;max-width:420px;padding:11px 14px;border:1px solid var(--line);border-radius:8px;font-size:14px;background:#fff}\n' +
'    .search:focus{outline:2px solid var(--purple);border-color:transparent}\n' +
'    .seg{display:inline-flex;background:#f4f4f5;padding:4px;border-radius:8px;gap:4px}\n' +
'    .seg button{border:0;background:transparent;padding:7px 14px;border-radius:6px;font-size:13px;font-weight:600;color:var(--muted);cursor:pointer}\n' +
'    .seg button.active{background:#fff;color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.08)}\n' +
'    .cats{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:28px}\n' +
'    .cat-btn{padding:8px 14px;border-radius:8px;border:1px solid var(--line);background:#fff;color:var(--muted);font-size:13px;font-weight:600;cursor:pointer}\n' +
'    .cat-btn.active{background:#09090b;color:#fff;border-color:#09090b}\n' +
'    .grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}\n' +
'    .card{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#fff;display:flex;flex-direction:column;transition:transform .18s ease,box-shadow .18s ease}\n' +
'    .card:hover{transform:translateY(-2px);box-shadow:0 12px 30px rgba(9,9,11,.06)}\n' +
'    .thumb{aspect-ratio:4/3;background:linear-gradient(135deg,#f5f3ff,#fafafa);display:flex;align-items:center;justify-content:center;overflow:hidden;color:var(--purple);font-family:"Outfit",sans-serif;font-weight:700;font-size:14px;padding:16px;text-align:center}\n' +
'    .thumb img{width:100%;height:100%;object-fit:cover}\n' +
'    .card-body{padding:18px;display:flex;flex-direction:column;flex:1;gap:8px}\n' +
'    .meta{font-size:12px;color:var(--muted);display:flex;gap:8px;align-items:center;flex-wrap:wrap}\n' +
'    .price{font-size:18px;font-weight:700;font-variant-numeric:tabular-nums}\n' +
'    .strike{font-size:13px;color:#71717a;text-decoration:line-through;margin-left:8px;font-variant-numeric:tabular-nums}\n' +
'    .card-actions{margin-top:auto;padding-top:12px;display:flex;gap:8px}\n' +
'    .card-actions .btn{flex:1;padding:10px 12px;font-size:13px}\n' +
'    .modal-backdrop{position:fixed;inset:0;background:rgba(9,9,11,.62);backdrop-filter:blur(4px);z-index:60;display:none;align-items:center;justify-content:center;padding:16px}\n' +
'    .modal-backdrop.open{display:flex}\n' +
'    .modal{background:#fff;color:var(--ink);border-radius:16px;max-width:520px;width:100%;padding:28px;position:relative;box-shadow:0 24px 60px rgba(0,0,0,.22)}\n' +
'    .modal-lg{max-width:760px;padding:0;overflow:hidden}\n' +
'    .close-btn{position:absolute;top:14px;right:14px;width:36px;height:36px;border-radius:8px;border:1px solid var(--line);background:#fff;cursor:pointer;font-size:18px;line-height:1}\n' +
'    .footer{border-top:1px solid var(--line);padding:40px 0;background:var(--surface);font-size:13px;color:var(--muted)}\n' +
'    .footer-inner{display:flex;flex-wrap:wrap;justify-content:space-between;gap:20px}\n' +
'    @media(max-width:960px){.hero-grid{grid-template-columns:1fr}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.nav{display:none}}\n' +
'    @media(max-width:620px){.grid{grid-template-columns:1fr}.hero{padding:40px 0}}\n' +
'  </style>\n' +
'</head>\n' +
'<body>\n' +
'  <div id="top-banner" class="banner" style="display:none"></div>\n' +
'  <header class="header">\n' +
'    <div class="container header-inner">\n' +
'      <a href="/" class="brand" id="nav-brand">' + brand + '</a>\n' +
'      <nav class="nav">\n' +
'        <a href="#catalog">Catalog</a>\n' +
'        <a href="#how-it-works">How It Works</a>\n' +
'        <a href="/admin">Admin</a>\n' +
'      </nav>\n' +
'      <a id="nav-wa" class="btn btn-dark" target="_blank" rel="noopener noreferrer">WhatsApp</a>\n' +
'    </div>\n' +
'  </header>\n' +
'  <section class="hero">\n' +
'    <div class="container hero-grid">\n' +
'      <div>\n' +
'        <div class="hero-kicker" id="hero-tagline"></div>\n' +
'        <h1 id="hero-title"></h1>\n' +
'        <p id="hero-subtitle"></p>\n' +
'        <div class="hero-actions">\n' +
'          <a href="#catalog" class="btn btn-primary">Browse Catalog</a>\n' +
'          <a id="hero-channel" class="btn btn-outline" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.28)" target="_blank" rel="noopener noreferrer">Join WhatsApp Channel</a>\n' +
'        </div>\n' +
'      </div>\n' +
'      <div class="hero-card" id="hero-media"></div>\n' +
'    </div>\n' +
'  </section>\n' +
'  <main id="catalog" class="section">\n' +
'    <div class="container">\n' +
'      <div class="toolbar">\n' +
'        <input id="search-input" class="search" type="search" placeholder="Search AI tools, subscriptions, courses, ebooks..." />\n' +
'        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">\n' +
'          <span id="rate-label" style="font-size:12px;color:var(--muted)"></span>\n' +
'          <div class="seg">\n' +
'            <button type="button" id="curr-pkr">PKR</button>\n' +
'            <button type="button" id="curr-usd">USD</button>\n' +
'          </div>\n' +
'        </div>\n' +
'      </div>\n' +
'      <div id="categories" class="cats"></div>\n' +
'      <div id="product-grid" class="grid"></div>\n' +
'      <div id="empty-state" style="display:none;text-align:center;padding:48px 16px;color:var(--muted)">No products matched your filter.</div>\n' +
'    </div>\n' +
'  </main>\n' +
'  <section id="how-it-works" class="section" style="border-top:1px solid var(--line);background:var(--surface)">\n' +
'    <div class="container">\n' +
'      <h2 style="font-size:28px;margin-bottom:24px">How WhatsApp Ordering Works</h2>\n' +
'      <div class="grid">\n' +
'        <div><h3 style="font-size:18px;margin-bottom:6px">01. Browse &amp; Select</h3><p style="margin:0;color:var(--muted);font-size:14px">Filter by category, search keywords, and view PKR or USD pricing with no customer login required.</p></div>\n' +
'        <div><h3 style="font-size:18px;margin-bottom:6px">02. Tap Buy Now</h3><p style="margin:0;color:var(--muted);font-size:14px">WhatsApp opens automatically with a pre-filled enquiry containing the product name, price, and link.</p></div>\n' +
'        <div><h3 style="font-size:18px;margin-bottom:6px">03. Confirm Directly</h3><p style="margin:0;color:var(--muted);font-size:14px">Enquiries are confirmed directly with our team on WhatsApp before payment and digital delivery.</p></div>\n' +
'      </div>\n' +
'    </div>\n' +
'  </section>\n' +
'  <footer class="footer">\n' +
'    <div class="container footer-inner">\n' +
'      <div><strong style="color:var(--ink)" id="footer-brand"></strong><div id="footer-note" style="margin-top:4px;max-width:60ch"></div></div>\n' +
'      <div style="display:flex;gap:20px;align-items:center">\n' +
'        <a id="footer-channel" target="_blank" rel="noopener noreferrer">WhatsApp Channel</a>\n' +
'        <a href="/admin">Admin Dashboard</a>\n' +
'      </div>\n' +
'    </div>\n' +
'  </footer>\n' +
'  <div id="channel-modal" class="modal-backdrop" role="dialog" aria-modal="true">\n' +
'    <div class="modal">\n' +
'      <button type="button" class="close-btn" id="close-channel" aria-label="Close popup">&times;</button>\n' +
'      <h2 id="channel-heading" style="font-size:26px;margin-bottom:10px;padding-right:36px"></h2>\n' +
'      <p id="channel-desc" style="color:var(--muted);font-size:15px;margin:0 0 22px"></p>\n' +
'      <div style="display:flex;gap:10px;flex-wrap:wrap">\n' +
'        <a id="channel-cta" class="btn btn-primary" target="_blank" rel="noopener noreferrer">Join WhatsApp Channel</a>\n' +
'        <button type="button" class="btn btn-outline" id="dismiss-channel">Maybe Later</button>\n' +
'      </div>\n' +
'    </div>\n' +
'  </div>\n' +
'  <div id="promo-modal" class="modal-backdrop" role="dialog" aria-modal="true">\n' +
'    <div class="modal">\n' +
'      <button type="button" class="close-btn" id="close-promo" aria-label="Close announcement">&times;</button>\n' +
'      <h2 id="promo-heading" style="font-size:24px;margin-bottom:10px;padding-right:36px"></h2>\n' +
'      <p id="promo-desc" style="color:var(--muted);font-size:15px;margin:0 0 22px"></p>\n' +
'      <a id="promo-cta" class="btn btn-dark">Explore Catalog</a>\n' +
'    </div>\n' +
'  </div>\n' +
'  <div id="detail-modal" class="modal-backdrop" role="dialog" aria-modal="true">\n' +
'    <div class="modal modal-lg" id="detail-content"></div>\n' +
'  </div>\n' +
'  <script>\n' +
'    window.__STORE__ = ' + payload + ';\n' +
'    (function(){\n' +
'      var data = window.__STORE__;\n' +
'      var settings = data.settings;\n' +
'      var currency = settings.currencyDefault === "USD" ? "USD" : "PKR";\n' +
'      var activeCategory = "all";\n' +
'      var searchTerm = "";\n' +
'      var CHANNEL_KEY = "vsh_wa_channel_dismissed";\n' +
'      var PROMO_KEY = "vsh_promo_dismissed";\n' +
'      function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/\\x27/g,"&#39;");}\n' +
'      function safeUrl(u){try{var t=String(u||"").trim();if(!t)return "#";if(t.startsWith("#")||t.startsWith("/"))return t;var p=new URL(t);return (p.protocol==="https:"||p.protocol==="http:")?p.toString():"#";}catch(e){return "#";}}\n' +
'      function normalizeWa(n){var d=String(n||"").replace(/\\D/g,"");if(d.startsWith("0")&&d.length===11)return "92"+d.slice(1);return d||"923314049113";}\n' +
'      function fmt(pkr){var rate=Number(settings.pkrPerUsdRate)>0?Number(settings.pkrPerUsdRate):278;var v=Number(pkr)||0;if(currency==="USD")return "$"+(v/rate).toFixed(2);return "PKR "+Math.round(v).toLocaleString("en-US");}\n' +
'      function availLabel(a){if(a==="limited")return "Limited Slots";if(a==="out_of_stock")return "Currently Unavailable";return "Available";}\n' +
'      function waBuyUrl(p){var alt=currency==="PKR"?"USD":"PKR";var rate=Number(settings.pkrPerUsdRate)>0?Number(settings.pkrPerUsdRate):278;var p1=fmt(p.pricePkr);var p2=alt==="USD"?"$"+((Number(p.pricePkr)||0)/rate).toFixed(2):"PKR "+Math.round(Number(p.pricePkr)||0).toLocaleString("en-US");var link=location.origin+"/?product="+encodeURIComponent(p.slug);var msg="Hello "+settings.brandName+",\\n\\nI would like to enquire about / purchase:\\nProduct: "+p.name+"\\nPrice: "+p1+" ("+p2+")\\nProduct Link: "+link+"\\n\\nPlease confirm availability and payment details.";return "https://wa.me/"+normalizeWa(settings.whatsappNumber)+"?text="+encodeURIComponent(msg);}\n' +
'      document.getElementById("nav-brand").textContent = settings.brandName;\n' +
'      document.getElementById("footer-brand").textContent = settings.brandName;\n' +
'      document.getElementById("footer-note").textContent = settings.footerNote || "";\n' +
'      document.getElementById("hero-tagline").textContent = settings.tagline;\n' +
'      document.getElementById("hero-title").textContent = settings.heroTitle;\n' +
'      document.getElementById("hero-subtitle").textContent = settings.heroSubtitle;\n' +
'      document.getElementById("hero-channel").href = safeUrl(settings.whatsappChannelUrl);\n' +
'      document.getElementById("footer-channel").href = safeUrl(settings.whatsappChannelUrl);\n' +
'      document.getElementById("nav-wa").href = "https://wa.me/"+normalizeWa(settings.whatsappNumber);\n' +
'      document.getElementById("rate-label").textContent = "1 USD = " + (Number(settings.pkrPerUsdRate)||278) + " PKR (configured)";\n' +
'      var heroMedia = document.getElementById("hero-media");\n' +
'      if(settings.heroImageUrl){heroMedia.innerHTML = "<img src=\\""+esc(safeUrl(settings.heroImageUrl))+"\\" alt=\\""+esc(settings.brandName)+"\\" />";}\n' +
'      else{heroMedia.innerHTML = "<div class=\\"hero-placeholder\\"><div style=\\"font-size:13px;color:#c4b5fd\\">"+esc(settings.tagline)+"</div><div><div style=\\"font-family:Outfit,sans-serif;font-size:32px;font-weight:700;line-height:1.1\\">6 Curated Categories</div><div style=\\"font-size:14px;color:#a1a1aa;margin-top:8px\\">AI Tools &middot; Subscriptions &middot; Courses &middot; Ebooks &middot; Editing &middot; Presets</div></div></div>";}\n' +
'      var banners = (data.announcements||[]).filter(function(a){return a.placement==="banner"&&a.active;});\n' +
'      if(banners.length){var b=banners[0];var bEl=document.getElementById("top-banner");bEl.style.display="flex";bEl.innerHTML="<span>"+esc(b.message)+"</span>"+(b.ctaLabel?"<a href=\\""+esc(safeUrl(b.ctaUrl))+"\\" target=\\"_blank\\" rel=\\"noopener noreferrer\\">"+esc(b.ctaLabel)+"</a>":"");}\n' +
'      function renderCategories(){\n' +
'        var el = document.getElementById("categories");\n' +
'        var html = "<button type=\\"button\\" class=\\"cat-btn "+(activeCategory==="all"?"active":"")+"\\" data-cat=\\"all\\">All Products</button>";\n' +
'        (data.categories||[]).forEach(function(c){html += "<button type=\\"button\\" class=\\"cat-btn "+(activeCategory===c.name?"active":"")+"\\" data-cat=\\""+esc(c.name)+"\\">"+esc(c.name)+"</button>";});\n' +
'        el.innerHTML = html;\n' +
'        el.querySelectorAll("button").forEach(function(btn){btn.addEventListener("click",function(){activeCategory=btn.getAttribute("data-cat");renderCategories();renderProducts();});});\n' +
'      }\n' +
'      function renderProducts(){\n' +
'        var grid = document.getElementById("product-grid");\n' +
'        var empty = document.getElementById("empty-state");\n' +
'        var list = (data.products||[]).filter(function(p){\n' +
'          if(activeCategory!=="all"&&p.category!==activeCategory)return false;\n' +
'          if(searchTerm){var hay=(p.name+" "+p.category+" "+p.shortDescription+" "+p.description).toLowerCase();if(!hay.includes(searchTerm))return false;}\n' +
'          return true;\n' +
'        });\n' +
'        if(!list.length){grid.innerHTML="";empty.style.display="block";return;}\n' +
'        empty.style.display="none";\n' +
'        grid.innerHTML = list.map(function(p){\n' +
'          var media = p.imageUrl ? "<img src=\\""+esc(safeUrl(p.imageUrl))+"\\" alt=\\""+esc(p.name)+"\\" />" : esc(p.category);\n' +
'          var strike = p.originalPricePkr && p.originalPricePkr > p.pricePkr ? "<span class=\\"strike\\">"+esc(fmt(p.originalPricePkr))+"</span>" : "";\n' +
'          return "<article class=\\"card\\"><div class=\\"thumb\\">"+media+"</div><div class=\\"card-body\\"><div class=\\"meta\\"><span>"+esc(p.category)+"</span><span>&middot;</span><span>"+esc(availLabel(p.availability))+"</span></div><h3 style=\\"font-size:18px\\">"+esc(p.name)+"</h3><p style=\\"margin:0;color:var(--muted);font-size:14px\\">"+esc(p.shortDescription)+"</p><div style=\\"margin-top:4px\\"><span class=\\"price\\">"+esc(fmt(p.pricePkr))+"</span>"+strike+"</div><div class=\\"card-actions\\"><button type=\\"button\\" class=\\"btn btn-outline\\" data-detail=\\""+esc(p.slug)+"\\">Details</button><a class=\\"btn btn-primary\\" href=\\""+esc(waBuyUrl(p))+"\\" target=\\"_blank\\" rel=\\"noopener noreferrer\\">Buy Now</a></div></div></article>";\n' +
'        }).join("");\n' +
'        grid.querySelectorAll("[data-detail]").forEach(function(btn){btn.addEventListener("click",function(){openDetail(btn.getAttribute("data-detail"));});});\n' +
'      }\n' +
'      function openDetail(slug){\n' +
'        var p = (data.products||[]).find(function(x){return x.slug===slug||x.id===slug;});\n' +
'        if(!p)return;\n' +
'        var modal = document.getElementById("detail-modal");\n' +
'        var box = document.getElementById("detail-content");\n' +
'        var features = (p.features||[]).map(function(f){return "<li style=\\"margin:4px 0\\">"+esc(f)+"</li>";}).join("");\n' +
'        box.innerHTML = "<button type=\\"button\\" class=\\"close-btn\\" id=\\"close-detail\\">&times;</button><div style=\\"display:grid;grid-template-columns:1fr 1fr\\"><div class=\\"thumb\\" style=\\"aspect-ratio:auto;min-height:280px\\">"+(p.imageUrl?"<img src=\\""+esc(safeUrl(p.imageUrl))+"\\" alt=\\""+esc(p.name)+"\\" />":esc(p.category))+"</div><div style=\\"padding:28px\\"><div class=\\"meta\\"><span>"+esc(p.category)+"</span><span>&middot;</span><span>"+esc(availLabel(p.availability))+"</span></div><h2 style=\\"font-size:24px;margin:8px 0\\">"+esc(p.name)+"</h2><div style=\\"margin-bottom:12px\\"><span class=\\"price\\" style=\\"font-size:22px\\">"+esc(fmt(p.pricePkr))+"</span></div><p style=\\"color:var(--muted);font-size:14px;margin:0 0 12px\\">"+esc(p.description)+"</p>"+(features?"<ul style=\\"padding-left:18px;font-size:13px;color:#3f3f46;margin:0 0 16px\\">"+features+"</ul>":"")+"<a class=\\"btn btn-primary\\" style=\\"width:100%\\" href=\\""+esc(waBuyUrl(p))+"\\" target=\\"_blank\\" rel=\\"noopener noreferrer\\">Buy Now on WhatsApp</a><div style=\\"font-size:12px;color:var(--muted);margin-top:10px\\">Enquiries open WhatsApp to "+esc(settings.whatsappNumber)+". Orders are confirmed manually.</div></div></div>";\n' +
'        modal.classList.add("open");\n' +
'        document.getElementById("close-detail").addEventListener("click",function(){modal.classList.remove("open");});\n' +
'      }\n' +
'      document.getElementById("detail-modal").addEventListener("click",function(e){if(e.target===this)this.classList.remove("open");});\n' +
'      function syncCurrency(){document.getElementById("curr-pkr").classList.toggle("active",currency==="PKR");document.getElementById("curr-usd").classList.toggle("active",currency==="USD");renderProducts();}\n' +
'      document.getElementById("curr-pkr").addEventListener("click",function(){currency="PKR";syncCurrency();});\n' +
'      document.getElementById("curr-usd").addEventListener("click",function(){currency="USD";syncCurrency();});\n' +
'      document.getElementById("search-input").addEventListener("input",function(e){searchTerm=e.target.value.trim().toLowerCase();renderProducts();});\n' +
'      var channelModal = document.getElementById("channel-modal");\n' +
'      var promoModal = document.getElementById("promo-modal");\n' +
'      var promos = (data.announcements||[]).filter(function(a){return a.placement==="popup"&&a.active;});\n' +
'      document.getElementById("channel-heading").textContent = settings.channelPopupHeading || "Join Our WhatsApp Channel";\n' +
'      document.getElementById("channel-desc").textContent = settings.channelPopupDescription || "";\n' +
'      document.getElementById("channel-cta").textContent = settings.channelPopupButtonLabel || "Join WhatsApp Channel";\n' +
'      document.getElementById("channel-cta").href = safeUrl(settings.whatsappChannelUrl);\n' +
'      function maybeShowPromo(){\n' +
'        if(!promos.length)return;\n' +
'        if(localStorage.getItem(PROMO_KEY)==="1")return;\n' +
'        var pr = promos[0];\n' +
'        document.getElementById("promo-heading").textContent = pr.title;\n' +
'        document.getElementById("promo-desc").textContent = pr.message;\n' +
'        var cta = document.getElementById("promo-cta");\n' +
'        cta.textContent = pr.ctaLabel || "Explore Catalog";\n' +
'        cta.href = safeUrl(pr.ctaUrl || "#catalog");\n' +
'        setTimeout(function(){promoModal.classList.add("open");}, 1200);\n' +
'      }\n' +
'      function dismissChannel(){\n' +
'        localStorage.setItem(CHANNEL_KEY,"1");\n' +
'        channelModal.classList.remove("open");\n' +
'        maybeShowPromo();\n' +
'      }\n' +
'      document.getElementById("close-channel").addEventListener("click",dismissChannel);\n' +
'      document.getElementById("dismiss-channel").addEventListener("click",dismissChannel);\n' +
'      document.getElementById("channel-cta").addEventListener("click",function(){localStorage.setItem(CHANNEL_KEY,"1");channelModal.classList.remove("open");});\n' +
'      document.getElementById("close-promo").addEventListener("click",function(){localStorage.setItem(PROMO_KEY,"1");promoModal.classList.remove("open");});\n' +
'      document.getElementById("promo-cta").addEventListener("click",function(){localStorage.setItem(PROMO_KEY,"1");promoModal.classList.remove("open");});\n' +
'      renderCategories();\n' +
'      syncCurrency();\n' +
'      if(localStorage.getItem(CHANNEL_KEY)!=="1"){channelModal.classList.add("open");}\n' +
'      var params = new URLSearchParams(location.search);\n' +
'      if(params.get("product")){openDetail(params.get("product"));}\n' +
'    })();\n' +
'  </script>\n' +
'</body>\n' +
'</html>';
}

app.get(['/', '/product/:slug'], async (_req, res) => {
  try {
    const data = await loadStorefront();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderStorefrontHtml(data));
  } catch (err) {
    console.error('SSR render error:', err.message);
    res.status(503).send('<!doctype html><html><body style="font-family:sans-serif;padding:40px"><h1>Service Temporarily Unavailable</h1><p>Please ensure MONGODB_URI is configured in your Vercel environment variables.</p></body></html>');
  }
});

export default app;

if (!process.env.VERCEL && process.env.NODE_ENV !== 'test') {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log('Victor Skill Hub | Store listening on port ' + port);
  });
}
