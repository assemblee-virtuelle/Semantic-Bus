// -----------------------------------------------------------------------------
// Test de non-régression — lib `xlsx` (SheetJS).
//
// Contexte : xlsx a été basculé de 0.18.5 (npm, sans correctif de sécurité) à
// 0.20.3 depuis le CDN officiel SheetJS (prototype pollution + ReDoS corrigés).
// Ce test verrouille l'API réellement utilisée en production
// (`dataTraitmentLibrary/exel/exel_traitment.js`) : read, write, utils.json_to_sheet,
// utils.sheet_to_json, book_new, book_append_sheet.
// -----------------------------------------------------------------------------

const {
  json_to_exel,
  exel_to_json,
  exel_traitment_client
} = require('../../dataTraitmentLibrary/exel/exel_traitment.js');

describe('xlsx (SheetJS) — non-régression après bump CDN 0.20.3', () => {
  const rows = [
    { a: 1, b: 'x' },
    { a: 2, b: 'y' }
  ];

  test('le module xlsx est la version CDN attendue', () => {
    const XLSX = require('xlsx');
    // 0.18.5 = dernière version npm (sans fix) ; on doit être au-dessus.
    expect(XLSX.version).toBe('0.20.3');
  });

  test('json_to_exel produit un buffer xlsx valide', () => {
    const buffer = json_to_exel(rows);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(0);
    // signature ZIP (xlsx = conteneur zip) : PK\x03\x04
    expect(buffer.subarray(0, 2).toString()).toBe('PK');
  });

  test('aller-retour json_to_exel -> exel_to_json conserve les données', async () => {
    const buffer = json_to_exel(rows);
    const sheets = await exel_to_json(buffer);
    expect(Array.isArray(sheets)).toBe(true);
    expect(sheets).toHaveLength(1);
    expect(sheets[0].name).toBe('data');
    expect(sheets[0].data).toEqual(rows);
  });

  test('exel_traitment_client lit les feuilles d\'un buffer', async () => {
    const buffer = json_to_exel(rows);
    const result = await exel_traitment_client([buffer]);
    expect(result.data).toBeDefined();
    expect(Object.keys(result.data)).toContain('data');
  });
});
