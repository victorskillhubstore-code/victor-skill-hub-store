import crypto from 'node:crypto';
import express from 'express';
import { MongoClient } from 'mongodb';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

const loginAttempts = new Map();
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function getSigningKey() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) {
    return process.env.SESSION_SECRET.trim();
  }
  const seed = (process.env.ADMIN_PASSWORD || '') + '::' + (process.env.ADMIN_USERNAME || '') + '::vsh-session';
  return crypto.createHash('sha256').update(seed).digest('hex');
}

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a || '')).digest();
  const hb = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function createToken(username) {
  const payload = Buffer.from(JSON.stringify({ u: username, exp: Date.now() + TOKEN_TTL_MS })).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningKey()).update(payload).digest('base64url');
  return payload + '.' + sig;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', getSigningKey()).update(payload).digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data || typeof data.u !== 'string' || typeof data.exp !== 'number') return null;
    if (Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function requireAdmin(req, res, next) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1] : '';
  const decoded = verifyToken(token);
  if (!decoded) return res.status(401).json({ error: 'Authentication required.' });
  req.adminUser = decoded.u;
  next();
}

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip) || { count: 0, resetAt: now + 15 * 60 * 1000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 15 * 60 * 1000;
  }
  entry.count += 1;
  loginAttempts.set(ip, entry);
  return entry.count <= 10;
}

async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri || !uri.trim()) throw new Error('Missing MONGODB_URI environment variable.');
  const dbName = (process.env.MONGODB_DB || 'victor_skill_hub').trim();
  if (!globalThis.__vshMongoClientPromise) {
    const client = new MongoClient(uri.trim(), { maxPoolSize: 5, serverSelectionTimeoutMS: 6000 });
    globalThis.__vshMongoClientPromise = client.connect();
  }
  const client = await globalThis.__vshMongoClientPromise;
  return client.db(dbName);
}

function stripId(doc) {
  if (!doc) return doc;
  const { _id, ...rest } = doc;
  return rest;
}

function cleanString(v, max = 500) {
  return String(v ?? '').trim().slice(0, max);
}

function cleanUrl(v) {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (s.startsWith('#') || (s.startsWith('/') && !s.startsWith('//'))) return s;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {}
  return '';
}

function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'item-' + Date.now();
}

app.post('/api/admin/login', (req, res) => {
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(String(ip))) {
    return res.status(429).json({ error: 'Too many login attempts. Please wait and try again.' });
  }
  const expectedUser = process.env.ADMIN_USERNAME;
  const expectedPass = process.env.ADMIN_PASSWORD;
  if (!expectedUser || !expectedPass) {
    return res.status(503).json({ error: 'ADMIN_USERNAME and ADMIN_PASSWORD must be configured in Vercel environment variables.' });
  }
  const username = cleanString(req.body?.username, 120);
  const password = String(req.body?.password ?? '');
  if (!safeEqual(username, expectedUser) || !safeEqual(password, expectedPass)) {
    return res.status(401).json({ error: 'Invalid credentials.' });
  }
  res.json({ token: createToken(expectedUser), username: expectedUser });
});

app.get('/api/admin/dashboard', requireAdmin, async (_req, res) => {
  try {
    const db = await getDb();
    const [products, categories, announcements, settingsDoc] = await Promise.all([
      db.collection('products').find({}).sort({ createdAt: -1 }).toArray(),
      db.collection('categories').find({}).sort({ sortOrder: 1 }).toArray(),
      db.collection('announcements').find({}).sort({ sortOrder: 1 }).toArray(),
      db.collection('settings').findOne({ id: 'store-settings' })
    ]);
    res.json({
      products: products.map(stripId),
      categories: categories.map(stripId),
      announcements: announcements.map(stripId),
      settings: stripId(settingsDoc) || {}
    });
  } catch (err) {
    res.status(500).json({ error: 'Unable to load dashboard data.' });
  }
});

app.post('/api/admin/products', requireAdmin, async (req, res) => {
  try {
    const db = await getDb();
    const b = req.body || {};
    const name = cleanString(b.name, 140);
    if (!name) return res.status(400).json({ error: 'Product name is required.' });
    const pricePkr = Math.max(0, Number(b.pricePkr) || 0);
    const originalPricePkr = b.originalPricePkr ? Math.max(0, Number(b.originalPricePkr) || 0) : null;
    const avail = ['in_stock', 'limited', 'out_of_stock'].includes(b.availability) ? b.availability : 'in_stock';
    const features = Array.isArray(b.features) ? b.features.map((f) => cleanString(f, 200)).filter(Boolean) : [];
    const now = new Date().toISOString();
    const product = {
      id: 'prod-' + crypto.randomUUID(),
      slug: slugify(b.slug || name),
      name,
      category: cleanString(b.category, 80) || 'AI Tools',
      pricePkr,
      originalPricePkr,
      shortDescription: cleanString(b.shortDescription, 260),
      description: cleanString(b.description, 2500),
      imageUrl: cleanUrl(b.imageUrl),
      features,
      deliveryNote: cleanString(b.deliveryNote, 260),
      availability: avail,
      featured: Boolean(b.featured),
      createdAt: now,
      updatedAt: now
    };
    await db.collection('products').insertOne({ ...product });
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ error: 'Unable to create product.' });
  }
});

app.put('/api/admin/products/:id', requireAdmin, async (req, res) => {
  try {
    const db = await getDb();
    const id = cleanString(req.params.id, 120);
    const existing = await db.collection('products').findOne({ id });
    if (!existing) return res.status(404).json({ error: 'Product not found.' });
    const b = req.body || {};
    const avail = ['in_stock', 'limited', 'out_of_stock'].includes(b.availability) ? b.availability : existing.availability;
    const updated = {
      ...stripId(existing),
      name: cleanString(b.name || existing.name, 140),
      slug: slugify(b.slug || b.name || existing.slug),
      category: cleanString(b.category || existing.category, 80),
      pricePkr: b.pricePkr !== undefined ? Math.max(0, Number(b.pricePkr) || 0) : existing.pricePkr,
      originalPricePkr: b.originalPricePkr !== undefined ? (b.originalPricePkr ? Math.max(0, Number(b.originalPricePkr) || 0) : null) : existing.originalPricePkr,
      shortDescription: b.shortDescription !== undefined ? cleanString(b.shortDescription, 260) : existing.shortDescription,
      description: b.description !== undefined ? cleanString(b.description, 2500) : existing.description,
      imageUrl: b.imageUrl !== undefined ? cleanUrl(b.imageUrl) : existing.imageUrl,
      features: Array.isArray(b.features) ? b.features.map((f) => cleanString(f, 200)).filter(Boolean) : existing.features,
      deliveryNote: b.deliveryNote !== undefined ? cleanString(b.deliveryNote, 260) : existing.deliveryNote,
      availability: avail,
      featured: b.featured !== undefined ? Boolean(b.featured) : existing.featured,
      updatedAt: new Date().toISOString()
    };
    await db.collection('products').replaceOne({ id }, { ...updated });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Unable to update product.' });
  }
});

app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
  try {
    const db = await getDb();
    const id = cleanString(req.params.id, 120);
    const result = await db.collection('products').deleteOne({ id });
    if (!result.deletedCount) return res.status(404).json({ error: 'Product not found.' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: 'Unable to delete product.' });
  }
});

app.post('/api/admin/categories', requireAdmin, async (req, res) => {
  try {
    const db = await getDb();
    const name = cleanString(req.body?.name, 80);
    if (!name) return res.status(400).json({ error: 'Category name is required.' });
    const category = {
      id: 'cat-' + crypto.randomUUID(),
      name,
      slug: slugify(name),
      description: cleanString(req.body?.description, 260),
      imageUrl: cleanUrl(req.body?.imageUrl),
      sortOrder: Number(req.body?.sortOrder) || 99
    };
    await db.collection('categories').insertOne({ ...category });
    res.status(201).json(category);
  } catch (err) {
    res.status(500).json({ error: 'Unable to create category.' });
  }
});

app.delete('/api/admin/categories/:id', requireAdmin, async (req, res) => {
  try {
    const db = await getDb();
    const id = cleanString(req.params.id, 120);
    await db.collection('categories').deleteOne({ id });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: 'Unable to delete category.' });
  }
});

app.post('/api/admin/announcements', requireAdmin, async (req, res) => {
  try {
    const db = await getDb();
    const b = req.body || {};
    const item = {
      id: 'ann-' + crypto.randomUUID(),
      title: cleanString(b.title, 120) || 'Store Announcement',
      message: cleanString(b.message, 500),
      ctaLabel: cleanString(b.ctaLabel, 60),
      ctaUrl: cleanUrl(b.ctaUrl),
      placement: b.placement === 'popup' ? 'popup' : 'banner',
      active: b.active !== false,
      sortOrder: Number(b.sortOrder) || 1,
      createdAt: new Date().toISOString()
    };
    await db.collection('announcements').insertOne({ ...item });
    res.status(201).json(item);
  } catch (err) {
    res.status(500).json({ error: 'Unable to save announcement.' });
  }
});

app.delete('/api/admin/announcements/:id', requireAdmin, async (req, res) => {
  try {
    const db = await getDb();
    await db.collection('announcements').deleteOne({ id: cleanString(req.params.id, 120) });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: 'Unable to delete announcement.' });
  }
});

app.put('/api/admin/settings', requireAdmin, async (req, res) => {
  try {
    const db = await getDb();
    const existing = stripId(await db.collection('settings').findOne({ id: 'store-settings' })) || {};
    const b = req.body || {};
    const rate = Number(b.pkrPerUsdRate);
    const updated = {
      ...existing,
      id: 'store-settings',
      brandName: cleanString(b.brandName ?? existing.brandName ?? 'Victor Skill Hub | Store', 100),
      tagline: cleanString(b.tagline ?? existing.tagline, 180),
      whatsappNumber: cleanString(b.whatsappNumber ?? existing.whatsappNumber, 30),
      whatsappChannelUrl: cleanUrl(b.whatsappChannelUrl ?? existing.whatsappChannelUrl),
      currencyDefault: b.currencyDefault === 'USD' ? 'USD' : 'PKR',
      pkrPerUsdRate: Number.isFinite(rate) && rate > 0 ? rate : (Number(existing.pkrPerUsdRate) || 278),
      heroTitle: cleanString(b.heroTitle ?? existing.heroTitle, 160),
      heroSubtitle: cleanString(b.heroSubtitle ?? existing.heroSubtitle, 320),
      heroImageUrl: cleanUrl(b.heroImageUrl ?? existing.heroImageUrl),
      channelPopupHeading: cleanString(b.channelPopupHeading ?? existing.channelPopupHeading, 120),
      channelPopupDescription: cleanString(b.channelPopupDescription ?? existing.channelPopupDescription, 320),
      channelPopupButtonLabel: cleanString(b.channelPopupButtonLabel ?? existing.channelPopupButtonLabel, 60),
      footerNote: cleanString(b.footerNote ?? existing.footerNote, 320),
      updatedAt: new Date().toISOString()
    };
    await db.collection('settings').replaceOne({ id: 'store-settings' }, updated, { upsert: true });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Unable to update settings.' });
  }
});

const ADMIN_HTML = '<!doctype html>\n' +
'<html lang="en">\n' +
'<head>\n' +
'  <meta charset="utf-8" />\n' +
'  <meta name="viewport" content="width=device-width,initial-scale=1" />\n' +
'  <title>Admin Dashboard — Victor Skill Hub | Store</title>\n' +
'  <style>\n' +
'    *{box-sizing:border-box}\n' +
'    body{margin:0;background:#fafafa;color:#09090b;font-family:system-ui,-apple-system,sans-serif;line-height:1.45}\n' +
'    .wrap{max-width:1160px;margin:0 auto;padding:24px}\n' +
'    .card{background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:20px;margin-bottom:20px}\n' +
'    .row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}\n' +
'    label{display:block;font-size:12px;font-weight:600;color:#52525b;margin-bottom:4px}\n' +
'    input,select,textarea{width:100%;padding:9px 11px;border:1px solid #d4d4d8;border-radius:8px;font:inherit;font-size:14px}\n' +
'    button{padding:9px 15px;border-radius:8px;border:1px solid transparent;font-weight:600;cursor:pointer;font-size:13px}\n' +
'    .btn-p{background:#6d28d9;color:#fff}\n' +
'    .btn-d{background:#09090b;color:#fff}\n' +
'    .btn-o{background:#fff;border-color:#d4d4d8;color:#09090b}\n' +
'    .btn-r{background:#fff;border-color:#fecaca;color:#b91c1c}\n' +
'    table{width:100%;border-collapse:collapse;font-size:13px}\n' +
'    th,td{padding:10px;border-bottom:1px solid #e4e4e7;text-align:left;vertical-align:top}\n' +
'    .tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px}\n' +
'    .tab{background:#f4f4f5;color:#52525b}.tab.active{background:#09090b;color:#fff}\n' +
'    @media(max-width:700px){.row{grid-template-columns:1fr}}\n' +
'  </style>\n' +
'</head>\n' +
'<body>\n' +
'  <div class="wrap">\n' +
'    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;gap:12px;flex-wrap:wrap">\n' +
'      <div><h1 style="margin:0;font-size:22px">Victor Skill Hub | Admin</h1><div style="font-size:12px;color:#52525b">WhatsApp enquiries are handled manually on WhatsApp — not automatic confirmed orders.</div></div>\n' +
'      <div style="display:flex;gap:8px"><a href="/" style="padding:9px 14px;border:1px solid #d4d4d8;border-radius:8px;text-decoration:none;color:#09090b;font-size:13px;font-weight:600">View Store</a><button id="logout-btn" class="btn-o" style="display:none">Sign Out</button></div>\n' +
'    </div>\n' +
'    <div id="login-view" class="card" style="max-width:420px;margin:48px auto">\n' +
'      <h2 style="margin:0 0 14px;font-size:18px">Admin Sign In</h2>\n' +
'      <div id="login-err" style="color:#b91c1c;font-size:13px;margin-bottom:10px"></div>\n' +
'      <form id="login-form">\n' +
'        <div style="margin-bottom:12px"><label>Username</label><input id="login-user" required /></div>\n' +
'        <div style="margin-bottom:14px"><label>Password</label><input id="login-pass" type="password" required /></div>\n' +
'        <button class="btn-p" style="width:100%" type="submit">Sign In</button>\n' +
'      </form>\n' +
'    </div>\n' +
'    <div id="app-view" style="display:none">\n' +
'      <div class="tabs">\n' +
'        <button class="tab active" data-tab="products">Products</button>\n' +
'        <button class="tab" data-tab="categories">Categories</button>\n' +
'        <button class="tab" data-tab="announcements">Announcements &amp; Banners</button>\n' +
'        <button class="tab" data-tab="settings">Store Settings</button>\n' +
'      </div>\n' +
'      <div id="tab-content"></div>\n' +
'    </div>\n' +
'  </div>\n' +
'  <script>\n' +
'    (function(){\n' +
'      var token = "";\n' +
'      var state = { products: [], categories: [], announcements: [], settings: {} };\n' +
'      var activeTab = "products";\n' +
'      function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/\\x27/g,"&#39;");}\n' +
'      async function api(url, opts){\n' +
'        opts = opts || {};\n' +
'        opts.headers = Object.assign({ "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}, opts.headers || {});\n' +
'        var res = await fetch(url, opts);\n' +
'        var data = await res.json().catch(function(){return {};});\n' +
'        if(!res.ok) throw new Error(data.error || "Request failed");\n' +
'        return data;\n' +
'      }\n' +
'      async function loadDashboard(){\n' +
'        state = await api("/api/admin/dashboard");\n' +
'        document.getElementById("login-view").style.display="none";\n' +
'        document.getElementById("app-view").style.display="block";\n' +
'        document.getElementById("logout-btn").style.display="inline-block";\n' +
'        render();\n' +
'      }\n' +
'      document.getElementById("login-form").addEventListener("submit", async function(e){\n' +
'        e.preventDefault();\n' +
'        document.getElementById("login-err").textContent = "";\n' +
'        try{\n' +
'          var res = await api("/api/admin/login", { method: "POST", body: JSON.stringify({ username: document.getElementById("login-user").value, password: document.getElementById("login-pass").value }) });\n' +
'          token = res.token;\n' +
'          await loadDashboard();\n' +
'        }catch(err){ document.getElementById("login-err").textContent = err.message; }\n' +
'      });\n' +
'      document.getElementById("logout-btn").addEventListener("click", function(){\n' +
'        token = "";\n' +
'        document.getElementById("app-view").style.display="none";\n' +
'        document.getElementById("logout-btn").style.display="none";\n' +
'        document.getElementById("login-view").style.display="block";\n' +
'      });\n' +
'      document.querySelectorAll(".tab").forEach(function(btn){\n' +
'        btn.addEventListener("click", function(){\n' +
'          activeTab = btn.getAttribute("data-tab");\n' +
'          document.querySelectorAll(".tab").forEach(function(t){ t.classList.toggle("active", t === btn); });\n' +
'          render();\n' +
'        });\n' +
'      });\n' +
'      function render(){\n' +
'        var el = document.getElementById("tab-content");\n' +
'        if(activeTab === "products"){\n' +
'          var catOpts = state.categories.map(function(c){return "<option value=\\""+esc(c.name)+"\\">"+esc(c.name)+"</option>";}).join("");\n' +
'          var rows = state.products.map(function(p){return "<tr><td><strong>"+esc(p.name)+"</strong><div style=\\"color:#71717a;font-size:12px\\">"+esc(p.category)+"</div></td><td>PKR "+Math.round(Number(p.pricePkr)||0).toLocaleString("en-US")+"</td><td>"+esc(p.availability)+"</td><td style=\\"white-space:nowrap\\"><button class=\\"btn-r\\" data-del-prod=\\""+esc(p.id)+"\\">Delete</button></td></tr>";}).join("");\n' +
'          el.innerHTML = "<div class=\\"card\\"><h3 style=\\"margin:0 0 12px\\">Add Product</h3><form id=\\"prod-form\\"><div class=\\"row\\"><div><label>Name</label><input id=\\"p-name\\" required /></div><div><label>Category</label><select id=\\"p-cat\\">"+catOpts+"</select></div><div><label>Price (PKR)</label><input id=\\"p-price\\" type=\\"number\\" min=\\"0\\" required /></div><div><label>Availability</label><select id=\\"p-avail\\"><option value=\\"in_stock\\">Available</option><option value=\\"limited\\">Limited Slots</option><option value=\\"out_of_stock\\">Out of Stock</option></select></div><div style=\\"grid-column:1/-1\\"><label>Image URL (optional HTTPS URL)</label><input id=\\"p-img\\" placeholder=\\"https://...\\" /></div><div style=\\"grid-column:1/-1\\"><label>Short Description</label><input id=\\"p-short\\" required /></div><div style=\\"grid-column:1/-1\\"><label>Full Description</label><textarea id=\\"p-desc\\" rows=\\"3\\"></textarea></div></div><div style=\\"margin-top:12px\\"><button class=\\"btn-p\\" type=\\"submit\\">Save Product</button></div></form></div><div class=\\"card\\"><h3 style=\\"margin:0 0 12px\\">Products ("+state.products.length+")</h3><div style=\\"overflow-x:auto\\"><table><thead><tr><th>Product</th><th>Price</th><th>Status</th><th>Action</th></tr></thead><tbody>"+rows+"</tbody></table></div></div>";\n' +
'          document.getElementById("prod-form").addEventListener("submit", async function(e){e.preventDefault();await api("/api/admin/products",{method:"POST",body:JSON.stringify({name:document.getElementById("p-name").value,category:document.getElementById("p-cat").value,pricePkr:Number(document.getElementById("p-price").value),availability:document.getElementById("p-avail").value,imageUrl:document.getElementById("p-img").value,shortDescription:document.getElementById("p-short").value,description:document.getElementById("p-desc").value})});await loadDashboard();});\n' +
'          el.querySelectorAll("[data-del-prod]").forEach(function(b){b.addEventListener("click", async function(){await api("/api/admin/products/"+encodeURIComponent(b.getAttribute("data-del-prod")),{method:"DELETE"});await loadDashboard();});});\n' +
'        } else if(activeTab === "categories"){\n' +
'          var crows = state.categories.map(function(c){return "<tr><td><strong>"+esc(c.name)+"</strong></td><td>"+esc(c.description)+"</td><td><button class=\\"btn-r\\" data-del-cat=\\""+esc(c.id)+"\\">Delete</button></td></tr>";}).join("");\n' +
'          el.innerHTML = "<div class=\\"card\\"><h3 style=\\"margin:0 0 12px\\">Add Category</h3><form id=\\"cat-form\\"><div class=\\"row\\"><div><label>Name</label><input id=\\"c-name\\" required /></div><div><label>Description</label><input id=\\"c-desc\\" /></div></div><div style=\\"margin-top:12px\\"><button class=\\"btn-p\\" type=\\"submit\\">Add Category</button></div></form></div><div class=\\"card\\"><table><thead><tr><th>Name</th><th>Description</th><th>Action</th></tr></thead><tbody>"+crows+"</tbody></table></div>";\n' +
'          document.getElementById("cat-form").addEventListener("submit", async function(e){e.preventDefault();await api("/api/admin/categories",{method:"POST",body:JSON.stringify({name:document.getElementById("c-name").value,description:document.getElementById("c-desc").value})});await loadDashboard();});\n' +
'          el.querySelectorAll("[data-del-cat]").forEach(function(b){b.addEventListener("click", async function(){await api("/api/admin/categories/"+encodeURIComponent(b.getAttribute("data-del-cat")),{method:"DELETE"});await loadDashboard();});});\n' +
'        } else if(activeTab === "announcements"){\n' +
'          var arows = state.announcements.map(function(a){return "<tr><td><strong>"+esc(a.title)+"</strong><div style=\\"font-size:12px;color:#71717a\\">"+esc(a.placement)+"</div></td><td>"+esc(a.message)+"</td><td><button class=\\"btn-r\\" data-del-ann=\\""+esc(a.id)+"\\">Delete</button></td></tr>";}).join("");\n' +
'          el.innerHTML = "<div class=\\"card\\"><h3 style=\\"margin:0 0 12px\\">Add Announcement / Banner</h3><form id=\\"ann-form\\"><div class=\\"row\\"><div><label>Title</label><input id=\\"a-title\\" required /></div><div><label>Placement</label><select id=\\"a-place\\"><option value=\\"banner\\">Top Banner</option><option value=\\"popup\\">Secondary Popup (after Channel popup)</option></select></div><div style=\\"grid-column:1/-1\\"><label>Message</label><textarea id=\\"a-msg\\" rows=\\"2\\" required></textarea></div><div><label>Button Label</label><input id=\\"a-cta\\" /></div><div><label>Button URL</label><input id=\\"a-url\\" placeholder=\\"https:// or #catalog\\" /></div></div><div style=\\"margin-top:12px\\"><button class=\\"btn-p\\" type=\\"submit\\">Save Announcement</button></div></form></div><div class=\\"card\\"><table><thead><tr><th>Title</th><th>Message</th><th>Action</th></tr></thead><tbody>"+arows+"</tbody></table></div>";\n' +
'          document.getElementById("ann-form").addEventListener("submit", async function(e){e.preventDefault();await api("/api/admin/announcements",{method:"POST",body:JSON.stringify({title:document.getElementById("a-title").value,placement:document.getElementById("a-place").value,message:document.getElementById("a-msg").value,ctaLabel:document.getElementById("a-cta").value,ctaUrl:document.getElementById("a-url").value,active:true})});await loadDashboard();});\n' +
'          el.querySelectorAll("[data-del-ann]").forEach(function(b){b.addEventListener("click", async function(){await api("/api/admin/announcements/"+encodeURIComponent(b.getAttribute("data-del-ann")),{method:"DELETE"});await loadDashboard();});});\n' +
'        } else if(activeTab === "settings"){\n' +
'          var s = state.settings || {};\n' +
'          el.innerHTML = "<div class=\\"card\\"><h3 style=\\"margin:0 0 12px\\">Store Settings &amp; Exchange Rate</h3><form id=\\"set-form\\"><div class=\\"row\\"><div><label>Brand Name</label><input id=\\"s-brand\\" value=\\""+esc(s.brandName||"")+"\\" /></div><div><label>WhatsApp Number</label><input id=\\"s-wa\\" value=\\""+esc(s.whatsappNumber||"")+"\\" /></div><div style=\\"grid-column:1/-1\\"><label>WhatsApp Channel URL</label><input id=\\"s-ch\\" value=\\""+esc(s.whatsappChannelUrl||"")+"\\" /></div><div><label>Default Currency</label><select id=\\"s-curr\\"><option value=\\"PKR\\" "+(s.currencyDefault!=="USD"?"selected":"")+">PKR</option><option value=\\"USD\\" "+(s.currencyDefault==="USD"?"selected":"")+">USD</option></select></div><div><label>Configurable Exchange Rate (PKR per 1 USD)</label><input id=\\"s-rate\\" type=\\"number\\" step=\\"0.01\\" min=\\"1\\" value=\\""+esc(s.pkrPerUsdRate||278)+"\\" /></div><div style=\\"grid-column:1/-1\\"><label>Hero Title</label><input id=\\"s-ht\\" value=\\""+esc(s.heroTitle||"")+"\\" /></div><div style=\\"grid-column:1/-1\\"><label>Hero Subtitle</label><textarea id=\\"s-hs\\" rows=\\"2\\">"+esc(s.heroSubtitle||"")+"</textarea></div><div style=\\"grid-column:1/-1\\"><label>Hero Image URL (optional)</label><input id=\\"s-hi\\" value=\\""+esc(s.heroImageUrl||"")+"\\" /></div></div><div style=\\"margin-top:14px\\"><button class=\\"btn-p\\" type=\\"submit\\">Save Settings</button><span id=\\"set-msg\\" style=\\"margin-left:10px;font-size:13px;color:#5b21b6\\"></span></div></form></div>";\n' +
'          document.getElementById("set-form").addEventListener("submit", async function(e){e.preventDefault();await api("/api/admin/settings",{method:"PUT",body:JSON.stringify({brandName:document.getElementById("s-brand").value,whatsappNumber:document.getElementById("s-wa").value,whatsappChannelUrl:document.getElementById("s-ch").value,currencyDefault:document.getElementById("s-curr").value,pkrPerUsdRate:Number(document.getElementById("s-rate").value),heroTitle:document.getElementById("s-ht").value,heroSubtitle:document.getElementById("s-hs").value,heroImageUrl:document.getElementById("s-hi").value})});document.getElementById("set-msg").textContent="Saved.";await loadDashboard();});\n' +
'        }\n' +
'      }\n' +
'    })();\n' +
'  </script>\n' +
'</body>\n' +
'</html>';

app.get(['/admin', '/admin/*'], (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(ADMIN_HTML);
});

export default app;

if (!process.env.VERCEL && process.env.NODE_ENV !== 'test') {
  const port = Number(process.env.PORT) || 3001;
  app.listen(port, () => {
    console.log('Victor Skill Hub | Admin listening on port ' + port);
  });
}
