// -----------------------------------------------------------------------------
// Test de non-régression — lib `nodemailer` + service mail.
//
// Contexte : nodemailer a été bumpé 7.x -> 10.6.3 (range vulnérable <= 10.1.3).
// Ce test verrouille l'API utilisée en prod (`main/server/services/mail.js`) :
// `createTransport(config)` puis `sendMail(options, cb)`, ainsi que les garde-fous
// de configuration.
// -----------------------------------------------------------------------------

jest.mock('nodemailer', () => ({
  createTransport: jest.fn()
}));

const nodemailer = require('nodemailer');

// La config est lue au chargement du module : on la mocke avant le require.
jest.mock('../../config.json', () => ({
  smtp: {
    host: 'smtp.example.org',
    port: 587,
    auth: { user: 'bot@example.org', pass: 'secret' }
  }
}));

const mailService = require('../../server/services/mail');

describe('nodemailer — non-régression après bump 10.6.3', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('la version de nodemailer est >= 10.2 (au-delà du range vulnérable)', () => {
    const pkg = require('nodemailer/package.json');
    const [major, minor] = pkg.version.split('.').map(Number);
    expect(major).toBeGreaterThanOrEqual(10);
    if (major === 10) expect(minor).toBeGreaterThanOrEqual(2);
  });

  test('createTransport est appelé avec la config smtp puis sendMail est invoqué', async () => {
    const sendMailMock = jest.fn((options, cb) => cb(null, { messageId: 'id-1', accepted: ['a@b.c'] }));
    nodemailer.createTransport.mockReturnValue({ sendMail: sendMailMock });

    const info = await mailService.sendMail({}, {}, { to: 'a@b.c', subject: 'sujet', text: 'corps' });

    expect(nodemailer.createTransport).toHaveBeenCalledTimes(1);
    expect(nodemailer.createTransport).toHaveBeenCalledWith(expect.objectContaining({
      host: 'smtp.example.org',
      auth: expect.objectContaining({ user: 'bot@example.org' })
    }));
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    const sentOptions = sendMailMock.mock.calls[0][0];
    // `from` est renseigné par défaut avec l'utilisateur SMTP
    expect(sentOptions.from).toBe('bot@example.org');
    expect(sentOptions.headers).toEqual(expect.objectContaining({ 'X-Laziness-level': 1000 }));
    expect(info.messageId).toBe('id-1');
  });

  test('une erreur de sendMail est propagée en rejet', async () => {
    const sendMailMock = jest.fn((options, cb) => cb(new Error('SMTP down')));
    nodemailer.createTransport.mockReturnValue({ sendMail: sendMailMock });

    await expect(
      mailService.sendMail({}, {}, { to: 'a@b.c', subject: 's', text: 't' })
    ).rejects.toThrow('SMTP down');
  });
});
