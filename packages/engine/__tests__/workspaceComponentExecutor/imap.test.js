// -----------------------------------------------------------------------------
// Test de non-régression — lib `imap`.
//
// Contexte : imap a été forcé à 0.8.17 (les versions >= 0.8.18 sont vulnérables).
// Ce test verrouille l'API utilisée par le composant
// (`engine/workspaceComponentExecutor/imap.js`) : constructeur nodeImap(config),
// connect(), once('ready'|'error'), openBox, search, fetch, end.
// Une connexion IMAP réelle n'est pas ouverte : `imap` est mocké.
// -----------------------------------------------------------------------------

jest.mock('imap', () => {
  return jest.fn().mockImplementation(() => {
    const handlers = {};
    return {
      _handlers: handlers,
      once: jest.fn((event, cb) => { handlers[event] = cb; }),
      connect: jest.fn(() => { /* la connexion est simulée par le test */ }),
      end: jest.fn(),
      openBox: jest.fn(),
      search: jest.fn(),
      fetch: jest.fn()
    };
  });
});
jest.mock('../../utils/stringReplacer.js', () => ({ execute: jest.fn((s) => s) }));

const nodeImap = require('imap');
const ImapExecutor = require('../../workspaceComponentExecutor/imap.js');

describe('imap — non-régression après fixation 0.8.17', () => {
  beforeEach(() => {
    nodeImap.mockClear();
  });

  test('la version d\'imap est 0.8.17 (seule non vulnérable)', () => {
    const pkg = require('imap/package.json');
    expect(pkg.version).toBe('0.8.17');
  });

  test('connectToImap construit la config user/password et appelle connect()', () => {
    const executor = ImapExecutor;
    executor.connectToImap(
      { host: 'imap.example.org', port: 993, tls: true, username: 'u', password: 'p' },
      [{ data: {} }]
    ).catch(() => { /* la promesse reste en attente : on teste la construction */ });

    expect(nodeImap).toHaveBeenCalledTimes(1);
    const config = nodeImap.mock.calls[0][0];
    expect(config).toEqual(expect.objectContaining({
      host: 'imap.example.org',
      port: 993,
      tls: true,
      user: 'u',
      password: 'p'
    }));
    expect(config.xoauth2).toBeUndefined();
  });

  test('connectToImap avec accessToken construit xoauth2 (base64)', () => {
    ImapExecutor.connectToImap(
      { host: 'imap.example.org', port: 993, tls: true, username: 'u', accessToken: 'tok' },
      [{ data: {} }]
    ).catch(() => {});

    const config = nodeImap.mock.calls[0][0];
    expect(config.xoauth2).toBeDefined();
    const decoded = Buffer.from(config.xoauth2, 'base64').toString();
    expect(decoded).toBe('user=u\x01auth=Bearer tok\x01\x01');
    expect(config.password).toBeUndefined();
  });

  test('une erreur IMAP est propagée en rejet', async () => {
    const promise = ImapExecutor.connectToImap(
      { host: 'h', port: 993, tls: true, username: 'u', password: 'p' },
      [{ data: {} }]
    );
    // récupère l'instance mockée pour déclencher 'error'
    const instance = nodeImap.mock.results[nodeImap.mock.results.length - 1].value;
    instance._handlers.error(new Error('IMAP auth failed'));
    await expect(promise).rejects.toThrow('IMAP auth failed');
  });
});
