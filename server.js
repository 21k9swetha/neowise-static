import { createServer } from 'node:http';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { categories } from './public/projects.js';
import { createStudentRouter } from './student.js';

const port = Number(process.env.PORT || 3000);
const production = process.env.NODE_ENV === 'production';
const host = process.env.HOST || (production ? '0.0.0.0' : '127.0.0.1');
const dataDir = resolve(process.env.NEOWISE_DATA_DIR || 'data');
const setupCode = process.env.NEOWISE_SETUP_CODE || (production ? '' : randomBytes(18).toString('base64url'));
const sessionLifetime = 60 * 60 * 24 * 7;
const maxImage = 3 * 1024 * 1024;
mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(resolve(dataDir, 'neowise.sqlite'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS admin (
    id INTEGER PRIMARY KEY CHECK (id = 1), email TEXT NOT NULL, salt TEXT NOT NULL, password TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, category TEXT NOT NULL,
    description TEXT NOT NULL, url TEXT NOT NULL, image_url TEXT,
    image_bytes BLOB, image_type TEXT, published INTEGER NOT NULL CHECK (published IN (0, 1))
  );
  CREATE TABLE IF NOT EXISTS testimonials (
    id INTEGER PRIMARY KEY, quote TEXT NOT NULL, name TEXT NOT NULL,
    attribution TEXT NOT NULL, published INTEGER NOT NULL CHECK (published IN (0, 1))
  );
`);

function seedPortfolio() {
  const version = db.prepare('PRAGMA user_version').get().user_version;
  if (version >= 1) return;
  const products = [
    {
      title: 'Ignited Minds Study Hall',
      category: 'Website',
      description: 'A website for a premium study hall, with a gallery, franchise information, and a direct way for prospective students to get in touch.',
      url: 'https://www.ignitedmindsstudyhall.com/',
      thumbnail: 'ignited-minds.jpg'
    },
    {
      title: 'Ekalavya AI',
      category: 'AI solution',
      description: 'An AI-powered study desk for exam preparation, with answer evaluation, structured feedback, and tools to track progress.',
      url: 'https://www.ekalavyaai.com/',
      thumbnail: 'ekalavya-ai.jpg'
    }
  ];
  const insert = db.prepare(`
    INSERT INTO projects (title, category, description, url, image_bytes, image_type, published)
    VALUES (?, ?, ?, ?, ?, 'image/jpeg', 1)
  `);
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('PRAGMA user_version').get().user_version < 1) {
      const existing = db.prepare('SELECT url FROM projects').all();
      const hosts = new Set(existing.map(project => new URL(project.url).hostname.replace(/^www\./, '')));
      for (const { title, category, description, url, thumbnail } of products) {
        if (hosts.has(new URL(url).hostname.replace(/^www\./, ''))) continue;
        const image = readFileSync(new URL(`./public/assets/${thumbnail}`, import.meta.url));
        insert.run(title, category, description, url, image);
      }
      db.exec('PRAGMA user_version = 1');
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

seedPortfolio();

const assets = new Map([
  ['/admin', ['admin.html', 'text/html']], ['/student.css', ['student.css', 'text/css']],
  ['/website.css', ['website.css', 'text/css']], ['/website.js', ['website.js', 'text/javascript']],
  ['/brand-motion.js', ['brand-motion.js', 'text/javascript']],
  ['/student.js', ['student.js', 'text/javascript']],
  ['/student-planner.js', ['student-planner.js', 'text/javascript']],
  ['/student-courses.js', ['student-courses.js', 'text/javascript']],
  ['/student-courses.css', ['student-courses.css', 'text/css']],
  ['/assets/mock-interviews-poster.png', ['assets/mock-interviews-poster.png', 'image/png']],
  ['/assets/campus-recruitment-poster.png', ['assets/campus-recruitment-poster.png', 'image/png']],
  ['/styles.css', ['styles.css', 'text/css']], ['/admin.css', ['admin.css', 'text/css']],
  ['/home.css', ['home.css', 'text/css']],
  ['/main.js', ['main.js', 'text/javascript']], ['/admin.js', ['admin.js', 'text/javascript']],
  ['/projects.js', ['projects.js', 'text/javascript']],
  ['/assets/learning-studio.png', ['assets/learning-studio.png', 'image/png']],
  ['/assets/edutech-hero.jpg', ['assets/edutech-hero.jpg', 'image/jpeg']],
  ['/assets/solutions-hero.jpg', ['assets/solutions-hero.jpg', 'image/jpeg']],
  ['/assets/forest.jpg', ['assets/forest.jpg', 'image/jpeg']],
  ['/assets/comet.png', ['assets/comet.png', 'image/png']],
  ['/assets/neowise-logo.png', ['assets/neowise-logo.png', 'image/png']],
  ['/assets/neowise-logo-animation.mp4', ['assets/neowise-logo-animation.mp4', 'video/mp4']],
  ['/assets/neowise-mark.png', ['assets/neowise-mark.png', 'image/png']]
]);
const websitePages = new Map([
  ['/', { file: 'index.html', skipTarget: '#main' }],
  ['/student', { file: 'student.html', skipTarget: '#student-main', portalCurrent: ' aria-current="page"' }]
]);

function renderWebsitePage({ file, skipTarget, portalCurrent = '' }) {
  const page = readFileSync(new URL(`./public/${file}`, import.meta.url), 'utf8');
  const layout = readFileSync(new URL('./public/website-layout.html', import.meta.url), 'utf8');
  return page.replace(/(<body[^>]*>\r?\n)([\s\S]*)(<\/body>)/, (_, opening, pageContent, closing) => {
    const slots = { skipTarget, portalCurrent, pageContent: pageContent.trimEnd() };
    return opening + layout.replace(/\{\{(\w+)\}\}/g, (_, slot) => slots[slot]) + closing;
  });
}
const findAdmin = db.prepare('SELECT * FROM admin WHERE id = 1');
const findProject = db.prepare('SELECT * FROM projects WHERE id = ?');
const attempts = new Map();

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function send(response, status, content, type = 'application/json') {
  const body = type === 'application/json' ? JSON.stringify(content) : content;
  response.writeHead(status, { 'Content-Type': type + (type.startsWith('image/') ? '' : '; charset=utf-8') });
  response.end(body);
}

function hash(value) {
  return createHash('sha256').update(value).digest();
}

function sessionToken(request) {
  const match = /(?:^|;\s*)neowise_session=([A-Za-z0-9_-]{43})(?:;|$)/.exec(request.headers.cookie || '');
  return match ? hash(match[1]).toString('hex') : null;
}

function signedIn(request) {
  const token = sessionToken(request);
  return token && db.prepare('SELECT token FROM sessions WHERE token = ? AND expires > ?').get(token, Date.now());
}

function setSessionCookie(response, token, maxAge) {
  response.setHeader('Set-Cookie', `neowise_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${production ? '; Secure' : ''}`);
}

function startSession(response) {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  db.prepare('DELETE FROM sessions WHERE expires <= ?').run(now);
  db.prepare('INSERT INTO sessions VALUES (?, ?)').run(hash(token).toString('hex'), now + sessionLifetime * 1000);
  setSessionCookie(response, token, sessionLifetime);
}

function limitAuth(request) {
  const now = Date.now();
  for (const [address, attempt] of attempts) {
    if (attempt.until <= now) attempts.delete(address);
  }
  const address = request.socket.remoteAddress;
  const attempt = attempts.get(address) || { count: 0, until: now + 15 * 60 * 1000 };
  if (attempt.count >= 12) throw new RequestError(429, 'Too many attempts. Try again in 15 minutes.');
  attempt.count++;
  attempts.set(address, attempt);
}

function validateOrigin(request) {
  const origin = request.headers.origin;
  const expected = process.env.NEOWISE_PUBLIC_ORIGIN;
  if (request.headers['sec-fetch-site'] === 'cross-site'
      || (origin && (expected ? origin !== expected : new URL(origin).host !== request.headers.host))) {
    throw new RequestError(403, 'Open the dashboard from this website and try again.');
  }
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new RequestError(415, 'Send this request as JSON.');
  }
}

async function jsonBody(request, limit) {
  validateOrigin(request);
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) {
      request.resume();
      throw new RequestError(413, 'The submission is too large. Use a thumbnail under 3 MB.');
    }
    chunks.push(chunk);
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    return parsed;
  } catch {
    throw new RequestError(400, 'The submission could not be read.');
  }
}

function asText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function asUrl(value, protocols, message) {
  const text = asText(value);
  try {
    const url = new URL(text);
    if (text.length > 2000 || !protocols.includes(url.protocol) || url.username || url.password) throw new Error();
    return url.href;
  } catch {
    throw new RequestError(400, message);
  }
}

function readThumbnail(data) {
  const match = /^data:image\/(?:png|jpeg|webp|gif);base64,([a-zA-Z0-9+/=]+)$/.exec(asText(data));
  if (!match) throw new RequestError(400, 'Choose a PNG, JPEG, WebP or GIF thumbnail.');
  const bytes = Buffer.from(match[1], 'base64');
  if (bytes.length > maxImage) throw new RequestError(413, 'Choose a thumbnail under 3 MB.');
  let type;
  if (bytes.length >= 24 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') type = 'image/png';
  if (bytes.length >= 4 && bytes.subarray(0, 3).toString('hex') === 'ffd8ff') type = 'image/jpeg';
  if (bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') type = 'image/webp';
  if (bytes.length >= 13 && ['GIF87a', 'GIF89a'].includes(bytes.toString('ascii', 0, 6))) type = 'image/gif';
  if (!type) throw new RequestError(400, 'The selected file is not a supported image.');
  return { bytes, type };
}

function projectView(row, admin = false) {
  const { id, title, category, description, url, image_url, image_type, published } = row;
  const view = { id, title, category, description, url, image: image_url || (image_type ? `/media/project/${id}` : null) };
  if (admin) Object.assign(view, { published: Boolean(published), imageUrl: image_url });
  return view;
}

function saveProject(body, current) {
  const title = asText(body.title);
  const category = asText(body.category);
  const description = asText(body.description);
  const url = asUrl(body.url, ['https:', 'http:'], 'Enter a complete project URL beginning with https:// or http://.');
  if (!title || title.length > 80 || !description || description.length > 240 || !categories.includes(category)) {
    throw new RequestError(400, 'Enter a title, a category and a description within the field limits.');
  }
  let imageUrl = current?.image_url ?? null;
  let imageBytes = current?.image_bytes ?? null;
  let imageType = current?.image_type ?? null;
  if (body.imageData) {
    const image = readThumbnail(body.imageData);
    imageBytes = image.bytes;
    imageType = image.type;
    imageUrl = null;
  } else if (asText(body.imageUrl)) {
    imageUrl = asUrl(body.imageUrl, ['https:'], 'Enter a thumbnail URL beginning with https://.');
    imageBytes = null;
    imageType = null;
  }
  if (!imageUrl && !imageBytes) throw new RequestError(400, 'Upload or paste a thumbnail image, or enter its HTTPS URL.');
  const fields = [title, category, description, url, imageUrl, imageBytes, imageType, body.published === true ? 1 : 0];
  if (current) {
    db.prepare('UPDATE projects SET title=?, category=?, description=?, url=?, image_url=?, image_bytes=?, image_type=?, published=? WHERE id=?').run(...fields, current.id);
    return projectView(findProject.get(current.id), true);
  }
  const inserted = db.prepare('INSERT INTO projects (title, category, description, url, image_url, image_bytes, image_type, published) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(...fields);
  return projectView(findProject.get(inserted.lastInsertRowid), true);
}

const routeStudent = createStudentRouter({ db, production, host, jsonBody, send, RequestError });

const server = createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' https: blob:; media-src 'self' https:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  try {
    const { pathname } = new URL(request.url, 'http://neowise.local');
    const { method } = request;
    const websitePage = websitePages.get(pathname);
    if (method === 'GET' && websitePage) {
      return send(response, 200, renderWebsitePage(websitePage), 'text/html');
    }
    const asset = assets.get(pathname);
    if (method === 'GET' && asset) {
      return send(response, 200, readFileSync(new URL(`./public/${asset[0]}`, import.meta.url)), asset[1]);
    }
    if (pathname.startsWith('/api/student/')) return await routeStudent(request, response, pathname);

    if (method === 'GET' && pathname === '/api/projects') {
      const rows = db.prepare('SELECT id, title, category, description, url, image_url, image_type, published FROM projects WHERE published = 1 ORDER BY id DESC').all();
      return send(response, 200, rows.map(row => projectView(row)));
    }

    if (method === 'GET' && pathname === '/api/testimonials') {
      const rows = db.prepare('SELECT quote, name, attribution FROM testimonials WHERE published = 1 ORDER BY id DESC').all();
      return send(response, 200, rows);
    }

    const media = /^\/media\/project\/(\d+)$/.exec(pathname);
    if (method === 'GET' && media) {
      const row = findProject.get(Number(media[1]));
      if (!row?.image_bytes || (!row.published && !signedIn(request))) throw new RequestError(404, 'Image not found.');
      return send(response, 200, Buffer.from(row.image_bytes), row.image_type);
    }

    if (method === 'GET' && pathname === '/api/admin/session') {
      const admin = findAdmin.get();
      return send(response, 200, { signedIn: Boolean(signedIn(request)), setup: !admin && Boolean(setupCode), email: signedIn(request) ? admin?.email : undefined });
    }

    if (method === 'POST' && (pathname === '/api/admin/signup' || pathname === '/api/admin/signin')) {
      const body = await jsonBody(request, 8192);
      limitAuth(request);
      const email = asText(body.email).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      const admin = findAdmin.get();
      if (pathname.endsWith('/signup')) {
        if (admin || !setupCode) throw new RequestError(403, 'Owner signup is closed.');
        if (!timingSafeEqual(hash(asText(body.setupCode)), hash(setupCode))) throw new RequestError(403, 'The owner setup code is incorrect.');
        if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 128) {
          throw new RequestError(400, 'Enter a valid email and a password of 12 to 128 characters.');
        }
        const salt = randomBytes(16).toString('hex');
        db.prepare('INSERT OR IGNORE INTO admin VALUES (1, ?, ?, ?)').run(email, salt, scryptSync(password, salt, 64).toString('hex'));
        if (db.prepare('SELECT changes() AS count').get().count !== 1) throw new RequestError(403, 'Owner signup is closed.');
      } else {
        const stored = admin ? Buffer.from(admin.password, 'hex') : Buffer.alloc(64);
        const candidate = scryptSync(password.slice(0, 128), admin?.salt || 'unregistered-owner', 64);
        if (!timingSafeEqual(stored, candidate) || !admin || email !== admin.email || password.length > 128) {
          throw new RequestError(401, 'The email or password is incorrect.');
        }
      }
      attempts.delete(request.socket.remoteAddress);
      startSession(response);
      return send(response, 200, { email });
    }

    if (pathname.startsWith('/api/admin/')) {
      if (!signedIn(request)) throw new RequestError(401, 'Sign in to manage projects.');
      if (method === 'POST' && pathname === '/api/admin/signout') {
        await jsonBody(request, 1024);
        db.prepare('DELETE FROM sessions WHERE token = ?').run(sessionToken(request));
        setSessionCookie(response, '', 0);
        return send(response, 200, { signedIn: false });
      }
      if (method === 'GET' && pathname === '/api/admin/projects') {
        const rows = db.prepare('SELECT id, title, category, description, url, image_url, image_type, published FROM projects ORDER BY id DESC').all();
        return send(response, 200, rows.map(row => projectView(row, true)));
      }
      if (pathname === '/api/admin/testimonials') {
        if (method === 'GET') {
          return send(response, 200, db.prepare('SELECT * FROM testimonials ORDER BY id DESC').all());
        }
        if (method === 'POST') {
          const body = await jsonBody(request, 8192);
          const quote = asText(body.quote);
          const name = asText(body.name);
          const attribution = asText(body.attribution);
          if (!quote || quote.length > 500 || !name || name.length > 80 || attribution.length > 120) {
            throw new RequestError(400, 'Enter a quote and client name within the field limits.');
          }
          db.prepare('INSERT INTO testimonials (quote, name, attribution, published) VALUES (?, ?, ?, 1)').run(quote, name, attribution);
          return send(response, 201, { published: true });
        }
      }
      if (pathname === '/api/admin/student-notifications' && method === 'POST') {
        const body = await jsonBody(request, 8192);
        const title = asText(body.title);
        const message = asText(body.message);
        if (!title || title.length > 100 || !message || message.length > 1000) {
          throw new RequestError(400, 'Enter a title and message within the field limits.');
        }
        db.prepare('INSERT INTO student_notices (title, body, published) VALUES (?, ?, ?)').run(title, message, Date.now());
        return send(response, 201, { published: true });
      }
      const testimonial = /^\/api\/admin\/testimonials\/(\d+)$/.exec(pathname);
      if (method === 'PUT' && testimonial) {
        const body = await jsonBody(request, 1024);
        if (typeof body.published !== 'boolean') throw new RequestError(400, 'Choose whether to publish this testimonial.');
        const changed = db.prepare('UPDATE testimonials SET published = ? WHERE id = ?').run(Number(body.published), Number(testimonial[1]));
        if (!changed.changes) throw new RequestError(404, 'Testimonial not found.');
        return send(response, 200, { published: body.published });
      }
      const edit = /^\/api\/admin\/projects\/(\d+)$/.exec(pathname);
      if ((method === 'POST' && pathname === '/api/admin/projects') || (method === 'PUT' && edit)) {
        const body = await jsonBody(request, 4 * 1024 * 1024 + 16384);
        const current = edit && findProject.get(Number(edit[1]));
        if (edit && !current) throw new RequestError(404, 'This project could not be found.');
        return send(response, edit ? 200 : 201, saveProject(body, current));
      }
    }

    throw new RequestError(404, 'Page not found.');
  } catch (error) {
    if (!(error instanceof RequestError)) console.error(error);
    if (!response.headersSent) send(response, error.status || 500, { error: error.status ? error.message : 'Something went wrong. Try again.' });
  }
});

server.listen(port, host, () => {
  console.log(`Neowise is running at http://${host}:${server.address().port}`);
  if (!findAdmin.get()) {
    if (production) {
      console.log(setupCode ? 'Owner signup is open with the configured setup code.' : 'Set NEOWISE_SETUP_CODE to enable first-owner signup.');
    } else {
      console.log(`Owner setup code: ${setupCode}`);
    }
  }
});
