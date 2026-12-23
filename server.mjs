import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || '0.0.0.0';
const DIST_DIR = path.join(__dirname, 'dist');
const DATA_DIR = path.join(__dirname, 'data');
const SCORES_FILE = path.join(DATA_DIR, 'leaderboard.json');
const CONFIG_FILE = path.join(DATA_DIR, 'quiz-config.json');
const MAX_BODY_BYTES = 15 * 1024 * 1024; // 15 MB to allow compressed photos in Admin config

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(SCORES_FILE)) {
    fs.writeFileSync(SCORES_FILE, '[]', 'utf-8');
  }
}

function writeJsonAtomic(filePath, data) {
  ensureDataDir();
  const tmpPath = `${filePath}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function sortScores(scores) {
  return [...scores].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (Boolean(a.nameGuessedFirstTry) !== Boolean(b.nameGuessedFirstTry)) {
      return a.nameGuessedFirstTry ? -1 : 1;
    }
    if ((a.nameAttempts ?? 1) !== (b.nameAttempts ?? 1)) {
      return (a.nameAttempts ?? 1) - (b.nameAttempts ?? 1);
    }
    return new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime();
  });
}

function readScores() {
  ensureDataDir();
  try {
    const raw = fs.readFileSync(SCORES_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? sortScores(parsed) : [];
  } catch {
    return [];
  }
}

function readConfig() {
  if (fs.existsSync(CONFIG_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
    } catch {
      // fall through to public/dist seed
    }
  }
  const distQuizData = path.join(DIST_DIR, 'quiz-data.json');
  if (fs.existsSync(distQuizData)) {
    try {
      return JSON.parse(fs.readFileSync(distQuizData, 'utf-8'));
    } catch {
      return null;
    }
  }
  return null;
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    req.on('error', reject);
  });
}

function serveStatic(res, pathname) {
  let relPath = pathname === '/' ? '/index.html' : decodeURIComponent(pathname);
  // Strip leading slash so path.join keeps it inside DIST_DIR
  relPath = relPath.replace(/^\/+/, '');
  let filePath = path.resolve(DIST_DIR, relPath);

  if (!filePath.startsWith(path.resolve(DIST_DIR))) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // Only fall back to index.html for extension-less SPA routes
    if (!path.extname(relPath)) {
      filePath = path.join(DIST_DIR, 'index.html');
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl =
    ext === '.html' || ext === '.json' ? 'no-cache' : 'public, max-age=3600';

  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': cacheControl,
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const { pathname } = url;
  const method = req.method || 'GET';

  try {
    // --- Shared Leaderboard API ---
    if (pathname === '/api/scores' && method === 'GET') {
      return sendJson(res, 200, { scores: readScores() });
    }

    if (pathname === '/api/scores' && method === 'POST') {
      const raw = await readBody(req);
      const entry = JSON.parse(raw || '{}');
      if (!entry || typeof entry.playerName !== 'string' || !entry.playerName.trim()) {
        return sendJson(res, 400, { error: 'playerName is required' });
      }
      const cleanEntry = {
        id: typeof entry.id === 'string' && entry.id ? entry.id : `score-${Date.now()}`,
        playerName: entry.playerName.trim().slice(0, 60),
        score: Number(entry.score) || 0,
        totalQuestions: Number(entry.totalQuestions) || 0,
        nameGuessedFirstTry: Boolean(entry.nameGuessedFirstTry),
        nameAttempts: Number(entry.nameAttempts) || 1,
        answers: Array.isArray(entry.answers) ? entry.answers : [],
        completedAt:
          typeof entry.completedAt === 'string' && entry.completedAt
            ? entry.completedAt
            : new Date().toISOString(),
        source: 'server',
      };
      const existing = readScores().filter((s) => s.id !== cleanEntry.id);
      const updated = sortScores([cleanEntry, ...existing]);
      writeJsonAtomic(SCORES_FILE, updated);
      return sendJson(res, 201, { scores: updated });
    }

    if (pathname === '/api/scores' && method === 'DELETE') {
      writeJsonAtomic(SCORES_FILE, []);
      return sendJson(res, 200, { scores: [] });
    }

    if (pathname.startsWith('/api/scores/') && method === 'DELETE') {
      const id = decodeURIComponent(pathname.slice('/api/scores/'.length));
      const updated = readScores().filter((s) => s.id !== id);
      writeJsonAtomic(SCORES_FILE, updated);
      return sendJson(res, 200, { scores: updated });
    }

    // --- Shared Admin Config API ---
    if (pathname === '/api/config' && method === 'GET') {
      const config = readConfig();
      return sendJson(res, 200, { config });
    }

    if (pathname === '/api/config' && method === 'POST') {
      const raw = await readBody(req);
      const body = JSON.parse(raw || '{}');
      const config = body?.config ?? body;
      if (!config || !Array.isArray(config.questions) || config.questions.length === 0) {
        return sendJson(res, 400, { error: 'Valid config with questions is required' });
      }
      writeJsonAtomic(CONFIG_FILE, config);
      return sendJson(res, 200, { ok: true, config });
    }

    if (pathname === '/api/config' && method === 'DELETE') {
      if (fs.existsSync(CONFIG_FILE)) {
        fs.unlinkSync(CONFIG_FILE);
      }
      return sendJson(res, 200, { ok: true, config: readConfig() });
    }

    // --- Static Files ---
    return serveStatic(res, pathname);
  } catch (err) {
    console.error('[server error]', err);
    return sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
});

ensureDataDir();
server.listen(PORT, HOST, () => {
  console.log(`Baby Name Reveal server running on:`);
  console.log(`  ➜ Local:   http://localhost:${PORT}/`);
  console.log(`  ➜ Network: http://${HOST}:${PORT}/`);
  console.log(`  ➜ Shared leaderboard file: ${SCORES_FILE}`);
});
