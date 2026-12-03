// -----------------------------------------------------------------------------
// Test de non-régression — lib `body-parser`.
//
// Contexte : body-parser a été bumpé 2.3.0 -> 2.4.0 (le range 2.0.0–2.3.0 était
// vulnérable). Ce test verrouille l'usage réel (middleware `json()` monté dans
// `engine/app.js`) : parsing d'un corps JSON et rejet d'un JSON invalide.
// Volontairement sans express : middleware testé directement via un serveur http
// natif (isole la lib testée).
// -----------------------------------------------------------------------------

const http = require('http');
const bodyParser = require('body-parser');

// Démarre un serveur qui applique le middleware body-parser puis renvoie req.body.
function startServer() {
  const json = bodyParser.json();
  const server = http.createServer((req, res) => {
    json(req, res, (err) => {
      if (err) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: true }));
        return;
      }
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ received: req.body }));
    });
  });
  return new Promise((resolve) => server.listen(0, () => resolve(server)));
}

function post(port, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, path: '/', method: 'POST', headers: { 'Content-Type': 'application/json' } },
      (res) => {
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(data) }));
      }
    );
    req.on('error', reject);
    req.end(body);
  });
}

describe('body-parser — non-régression après bump 2.4.0', () => {
  test('la version installée est >= 2.4.0', () => {
    const pkg = require('body-parser/package.json');
    const [major, minor] = pkg.version.split('.').map(Number);
    expect(major).toBe(2);
    expect(minor).toBeGreaterThanOrEqual(4);
  });

  test('le middleware json() parse un corps JSON', async () => {
    const server = await startServer();
    try {
      const res = await post(server.address().port, JSON.stringify({ a: 1, b: 'x' }));
      expect(res.status).toBe(200);
      expect(res.data).toEqual({ received: { a: 1, b: 'x' } });
    } finally {
      server.close();
    }
  });

  test('le middleware json() rejette un corps JSON invalide', async () => {
    const server = await startServer();
    try {
      const res = await post(server.address().port, '{ invalid json');
      expect(res.status).toBe(400);
      expect(res.data).toEqual({ error: true });
    } finally {
      server.close();
    }
  });
});
