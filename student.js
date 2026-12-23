import { createHash, randomBytes, randomInt } from 'node:crypto';

const sessionAge = 60 * 60 * 24 * 30;
const challengeAge = 10 * 60 * 1000;
const tokenFormat = /^[A-Za-z0-9_-]{43}$/;
const fields = {
  name: 100, email: 254, about: 500, rollNumber: 50, joined: 10,
  personal: 250, address: 300, contactPhone: 32, education: 250, graduationYear: 4, preferredCourse: 80
};

function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

function normalizePhone(value) {
  const input = typeof value === 'string' ? value.trim().replace(/[ ().-]/g, '') : '';
  const phone = /^\d{10}$/.test(input) ? '+91' + input : input;
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : '';
}

function lessonSource(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && /\.(?:mp4|webm)$/i.test(url.pathname)) {
      return url.href;
    }
  } catch {
    return null;
  }
  return null;
}

export function createStudentRouter({ db, production, host, jsonBody, send, RequestError }) {
  const demo = !production && ['127.0.0.1', '::1'].includes(host) && process.env.NEOWISE_STUDENT_DEMO === '1';
  const service = process.env.TWILIO_VERIFY_SERVICE_SID || '';
  const key = process.env.TWILIO_API_KEY_SID;
  const secret = process.env.TWILIO_API_KEY_SECRET;
  const sms = /^VA[0-9a-f]{32}$/i.test(service) && Boolean(key && secret);

  db.exec(`
    CREATE TABLE IF NOT EXISTS student_accounts (
      phone TEXT PRIMARY KEY, profile TEXT NOT NULL DEFAULT '{}'
    );
    CREATE TABLE IF NOT EXISTS student_sessions (
      token TEXT PRIMARY KEY, phone TEXT NOT NULL, expires INTEGER NOT NULL, mode TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS student_challenges (
      token TEXT PRIMARY KEY, phone TEXT NOT NULL, sid TEXT NOT NULL, expires INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0, mode TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS student_otp_requests (phone TEXT NOT NULL, address TEXT NOT NULL, at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS student_otp_requests_at ON student_otp_requests (at);
    CREATE TABLE IF NOT EXISTS student_notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, body TEXT NOT NULL, published INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS student_notice_reads (
      phone TEXT PRIMARY KEY, last_id INTEGER NOT NULL
    );
  `);

  function cookie(request) {
    const raw = /(?:^|;\s*)neowise_student=([A-Za-z0-9_-]{43})(?:;|$)/.exec(request.headers.cookie || '');
    return raw ? digest(raw[1]) : '';
  }

  function setCookie(response, token, age) {
    response.setHeader('Set-Cookie', `neowise_student=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${production ? '; Secure' : ''}`);
  }

  function getStudent(request, mode) {
    return db.prepare(`
      SELECT student_accounts.phone, profile FROM student_sessions
      JOIN student_accounts USING (phone) WHERE token = ? AND expires > ? AND mode = ?
    `).get(cookie(request), Date.now(), mode);
  }

  function view(student) {
    if (!student) return null;
    const phone = student.phone.replace(/^demo:/, '');
    const contactPhone = student.phone.startsWith('demo:') ? '' : phone;
    return { contactPhone, ...JSON.parse(student.profile), phone };
  }

  function reserveOtp(phone, remoteAddress, now) {
    const window = 60 * 60 * 1000;
    const address = digest(remoteAddress || 'unknown');
    const phoneKey = digest(phone);
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('DELETE FROM student_otp_requests WHERE at <= ?').run(now - window);
      const rate = db.prepare(`
        SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE phone = ?) AS phone_total,
          COUNT(*) FILTER (WHERE address = ?) AS address_total,
          COUNT(*) FILTER (WHERE phone = ? AND at > ?) AS recent
        FROM student_otp_requests
      `).get(phoneKey, address, phoneKey, now - 30_000);
      if (rate.recent) throw new RequestError(429, 'Wait 30 seconds before requesting another code.');
      if (rate.phone_total >= 5 || rate.address_total >= 20 || rate.total >= 100) {
        throw new RequestError(429, 'Too many code requests. Try again later.');
      }
      db.prepare('INSERT INTO student_otp_requests VALUES (?, ?, ?)').run(phoneKey, address, now);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  async function verifyApi(path, params) {
    let response;
    try {
      response = await fetch(`https://verify.twilio.com/v2/Services/${service}/${path}`, {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + Buffer.from(key + ':' + secret).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams(params),
        signal: AbortSignal.timeout(9000)
      });
    } catch {
      throw new RequestError(503, 'SMS verification is temporarily unavailable. Try again shortly.');
    }
    if (path === 'VerificationCheck' && response.status === 404) {
      throw new RequestError(410, 'This code expired or was already used. Request a new one.');
    }
    if (response.status === 429) throw new RequestError(429, 'Too many verification attempts. Try again later.');
    if (!response.ok) throw new RequestError(503, 'SMS verification could not complete. Please try again.');
    return response.json();
  }

  return async function routeStudent(request, response, path) {
    const method = request.method;
    const local = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(request.headers.host || '');
    const mode = sms ? 'sms' : demo && local ? 'demo' : 'unavailable';
    if (path === '/api/student/session' && method === 'GET') {
      return send(response, 200, { mode, student: view(getStudent(request, mode)) });
    }

    if (path === '/api/student/mock-videos' && method === 'GET') {
      if (!getStudent(request, mode)) throw new RequestError(401, 'Sign in to watch course videos.');
      return send(response, 200, {
        intro: lessonSource(process.env.NEOWISE_IGP_INTRO_VIDEO_URL),
        elitmus: lessonSource(process.env.NEOWISE_IGP_ELITMUS_VIDEO_URL)
      });
    }

    if (path === '/api/student/notifications') {
      const student = getStudent(request, mode);
      if (!student) throw new RequestError(401, 'Sign in to view notifications.');
      if (method === 'GET') {
        const last = db.prepare('SELECT last_id FROM student_notice_reads WHERE phone = ?').get(student.phone)?.last_id ?? 0;
        const items = db.prepare('SELECT id, title, body, published FROM student_notices ORDER BY id DESC LIMIT 50').all();
        const unread = db.prepare('SELECT COUNT(*) AS total FROM student_notices WHERE id > ?').get(last).total;
        return send(response, 200, { items: items.map(item => ({ ...item, unread: item.id > last })), unread });
      }
      if (method === 'POST') {
        const { through } = await jsonBody(request, 1024);
        if (!Number.isSafeInteger(through) || !db.prepare('SELECT id FROM student_notices WHERE id = ?').get(through)) {
          throw new RequestError(400, 'Refresh notifications and try again.');
        }
        db.prepare(`
          INSERT INTO student_notice_reads (phone, last_id) VALUES (?, ?)
          ON CONFLICT (phone) DO UPDATE SET last_id = MAX(last_id, excluded.last_id)
        `).run(student.phone, through);
        return send(response, 200, { read: true });
      }
    }

    if (path === '/api/student/otp' && method === 'POST') {
      const body = await jsonBody(request, 1024);
      if (mode === 'unavailable') throw new RequestError(503, 'SMS sign-in is not set up yet. You can still use the Android app.');
      const phone = normalizePhone(body.phone);
      if (!phone) throw new RequestError(400, 'Enter a mobile number. Include the country code outside India.');
      const now = Date.now();
      let demoCode;
      let sid;
      if (mode === 'demo') {
        demoCode = String(randomInt(100000, 1000000));
        sid = digest(demoCode);
      } else {
        reserveOtp(phone, request.socket.remoteAddress, now);
        const result = await verifyApi('Verifications', { To: phone, Channel: 'sms' });
        if (result.status === 'pending' && /^VE[0-9a-f]{32}$/i.test(result.sid)) sid = result.sid;
      }
      if (!sid) {
        throw new RequestError(503, 'A verification code could not be sent. Try again.');
      }
      const challenge = randomBytes(32).toString('base64url');
      db.prepare('DELETE FROM student_challenges WHERE expires <= ?').run(now);
      if (typeof body.previousChallenge === 'string' && tokenFormat.test(body.previousChallenge)) {
        db.prepare('DELETE FROM student_challenges WHERE token = ? AND phone = ? AND mode = ?')
          .run(digest(body.previousChallenge), phone, mode);
      }
      db.prepare('INSERT INTO student_challenges (token, phone, sid, expires, mode) VALUES (?, ?, ?, ?, ?)')
        .run(digest(challenge), phone, sid, now + challengeAge, mode);
      return send(response, 200, { challenge, phone, demoCode });
    }

    if (path === '/api/student/verify' && method === 'POST') {
      const body = await jsonBody(request, 1024);
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      if (email && (email.length > fields.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
        throw new RequestError(400, 'Enter a valid email address.');
      }
      if (typeof body.challenge !== 'string' || !tokenFormat.test(body.challenge)
          || typeof body.code !== 'string' || !/^\d{4,10}$/.test(body.code)) {
        throw new RequestError(400, 'Enter the verification code from your message.');
      }
      const challengeKey = digest(body.challenge);
      const now = Date.now();
      const challenge = db.prepare(`
        UPDATE student_challenges SET attempts = attempts + 1
        WHERE token = ? AND expires > ? AND attempts < 5 AND mode = ?
        RETURNING phone, sid
      `).get(challengeKey, now, mode);
      if (!challenge) throw new RequestError(410, 'This code expired or reached its attempt limit. Request a new one.');
      const approved = mode === 'demo'
        ? challenge.sid === digest(body.code)
        : (await verifyApi('VerificationCheck', { VerificationSid: challenge.sid, Code: body.code })).status === 'approved';
      if (!approved) throw new RequestError(401, 'That code did not match. Try again.');
      const token = randomBytes(32).toString('base64url');
      const account = mode === 'demo' ? 'demo:' + challenge.phone : challenge.phone;
      db.exec('BEGIN IMMEDIATE');
      try {
        const consumed = db.prepare('DELETE FROM student_challenges WHERE token = ? AND expires > ?').run(challengeKey, Date.now());
        if (!consumed.changes) throw new RequestError(410, 'This code was already used or expired. Request a new one.');
        const initialProfile = email ? JSON.stringify({ email }) : '{}';
        db.prepare('INSERT OR IGNORE INTO student_accounts (phone, profile) VALUES (?, ?)').run(account, initialProfile);
        db.prepare('DELETE FROM student_sessions WHERE expires <= ? OR token = ?').run(now, cookie(request));
        db.prepare('INSERT INTO student_sessions VALUES (?, ?, ?, ?)').run(digest(token), account, now + sessionAge * 1000, mode);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      setCookie(response, token, sessionAge);
      return send(response, 200, { student: view(db.prepare('SELECT phone, profile FROM student_accounts WHERE phone = ?').get(account)) });
    }

    if (path === '/api/student/signout' && method === 'POST') {
      await jsonBody(request, 1024);
      db.prepare('DELETE FROM student_sessions WHERE token = ?').run(cookie(request));
      setCookie(response, '', 0);
      return send(response, 200, { student: null });
    }

    if (path === '/api/student/profile' && method === 'PUT') {
      const student = getStudent(request, mode);
      if (!student) throw new RequestError(401, 'Sign in again to save your profile.');
      const body = await jsonBody(request, 8192);
      const profile = JSON.parse(student.profile);
      for (const [field, max] of Object.entries(fields)) {
        if (!Object.hasOwn(body, field)) continue;
        const value = typeof body[field] === 'string' ? body[field].trim() : '';
        if (value.length > max) throw new RequestError(400, 'A profile field is too long.');
        profile[field] = value;
      }
      if (profile.contactPhone) {
        profile.contactPhone = normalizePhone(profile.contactPhone);
        if (!profile.contactPhone) throw new RequestError(400, 'Enter a 10-digit mobile number or include the country code.');
      }
      if (profile.graduationYear && !/^[0-9]{4}$/.test(profile.graduationYear)) {
        throw new RequestError(400, 'Enter a four-digit graduation year.');
      }
      if (profile.preferredCourse && !['Mock Interviews', 'Campus Recruitment Written Tests'].includes(profile.preferredCourse)) {
        throw new RequestError(400, 'Choose a listed course.');
      }
      if (!profile.name) throw new RequestError(400, 'Enter your name.');
      if (profile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) throw new RequestError(400, 'Enter a valid email address.');
      if (profile.joined && !/^\d{4}-\d{2}-\d{2}$/.test(profile.joined)) throw new RequestError(400, 'Enter a valid joining date.');
      db.prepare('UPDATE student_accounts SET profile = ? WHERE phone = ?').run(JSON.stringify(profile), student.phone);
      return send(response, 200, { student: view({ ...student, profile: JSON.stringify(profile) }) });
    }

    throw new RequestError(404, 'Page not found.');
  };
}
