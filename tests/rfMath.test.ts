import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SPECTRUM_BANDS } from '../src/data/spectrumBands.ts';
import {
  calculateEarthBulgeMeters,
  calculateFresnelRadiusMeters,
  calculateFsplDb,
  checkEirpCompliance,
  findMatchingBands,
  formatRulerTickLabel,
  parseFrequencyInput,
} from '../src/lib/rfMath.ts';

describe('formatRulerTickLabel', () => {
  it('preserves trailing zeros on integer MHz ticks', () => {
    assert.equal(formatRulerTickLabel(500, 1000), '500 MHz');
    assert.equal(formatRulerTickLabel(650, 240), '650 MHz');
    assert.equal(formatRulerTickLabel(700, 240), '700 MHz');
    assert.equal(formatRulerTickLabel(750, 240), '750 MHz');
    assert.equal(formatRulerTickLabel(800, 240), '800 MHz');
    assert.equal(formatRulerTickLabel(850, 240), '850 MHz');
  });

  it('formats GHz ticks cleanly with Indonesian comma decimals', () => {
    assert.equal(formatRulerTickLabel(10000, 20000), '10 GHz');
    assert.equal(formatRulerTickLabel(20000, 20000), '20 GHz');
    assert.equal(formatRulerTickLabel(30000, 20000), '30 GHz');
    assert.equal(formatRulerTickLabel(1800, 2000), '1,8 GHz');
    assert.equal(formatRulerTickLabel(2400, 1000), '2,4 GHz');
    assert.equal(formatRulerTickLabel(2450, 120), '2,45 GHz');
    assert.equal(formatRulerTickLabel(2412.5, 100), '2,413 GHz');
  });
});

describe('RF core calculations', () => {
  it('computes expected FSPL at 1000 MHz and 1 km', () => {
    const fspl = calculateFsplDb(1000, 1);
    assert.ok(Math.abs(fspl - 92.44) < 0.01);
  });

  it('computes Fresnel F1 and Earth bulge safely for zero/invalid inputs', () => {
    assert.equal(calculateFresnelRadiusMeters(0, 5, 5), 0);
    assert.equal(calculateEarthBulgeMeters(5, 5, 0), 0);
    const f1 = calculateFresnelRadiusMeters(2400, 5, 5);
    assert.ok(f1 > 17 && f1 < 18);
  });

  it('parses Indonesian decimal commas and finds matching bands', () => {
    assert.equal(parseFrequencyInput('2,4 GHz'), 2400);
    const matched = findMatchingBands(SPECTRUM_BANDS, '703 MHz', 'all', 'all');
    assert.ok(matched.some((band) => band.id === 'cell-n28-700'));
  });

  it('flags EIRP limit violations on class-license bands', () => {
    const wifi58 = SPECTRUM_BANDS.find((band) => band.id === 'wifi-5g-5800');
    assert.ok(wifi58);
    assert.equal(checkEirpCompliance(39, wifi58).isCompliant, false);
    assert.equal(checkEirpCompliance(36, wifi58).isCompliant, true);
  });
});
