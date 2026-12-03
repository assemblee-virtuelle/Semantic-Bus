// -----------------------------------------------------------------------------
// Test de non-régression — lib `jsonld`.
//
// Contexte : jsonld a été bumpé 8.3.3 -> 9.0.0 (corrige `undici` 5.x vulnérable
// et `@fastify/busboy`). Ce test verrouille l'API réellement utilisée en prod
// (`engine/workspaceComponentExecutor/jsonld-conversion.js`) : `jsonld.frame`.
// -----------------------------------------------------------------------------

const jsonld = require('jsonld');
const JsonLdConversion = require('../../workspaceComponentExecutor/jsonld-conversion.js');

describe('jsonld — non-régression après bump 9.0.0', () => {
  const document = {
    '@context': { name: 'http://schema.org/name', age: 'http://schema.org/age' },
    '@id': 'http://example.org/alice',
    name: 'Alice',
    age: 30
  };

  test('la version de jsonld est >= 9 (undici corrigé)', () => {
    const pkg = require('jsonld/package.json');
    expect(parseInt(pkg.version.split('.')[0], 10)).toBeGreaterThanOrEqual(9);
  });

  test('jsonld.frame est exposé et fonctionnel', async () => {
    expect(typeof jsonld.frame).toBe('function');
    const framed = await jsonld.frame(document, {});
    expect(framed).toBeDefined();
    expect(framed['http://schema.org/name']).toBe('Alice');
  });

  test('composant jsonld-conversion : sans configObject, données inchangées', async () => {
    const result = await JsonLdConversion.pull(
      { specificData: {} },
      [{ data: document }],
      {}
    );
    expect(result.data).toEqual(document);
  });

  test('composant jsonld-conversion : avec configObject, frame appliqué', async () => {
    const result = await JsonLdConversion.pull(
      { specificData: { configObject: {} } },
      [{ data: document }],
      {}
    );
    expect(result.data['http://schema.org/name']).toBe('Alice');
  });

  test('le format JSON-LD compacté est préservé', async () => {
    const compacted = await jsonld.compact(
      { '@id': 'http://example.org/alice', 'http://schema.org/name': 'Alice' },
      document['@context']
    );
    expect(compacted.name).toBe('Alice');
  });
});
