import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SPECTRUM_BANDS } from '../src/data/spectrumBands.ts';
import {
  buildLinkReportCsv,
  parseProjectJson,
  serializeProjectJson,
} from '../src/lib/exportReport.ts';
import { calculateLinkBudget } from '../src/lib/rfMath.ts';

const SAMPLE_BAND = SPECTRUM_BANDS.find((band) => band.id === 'cell-n28-700');
assert.ok(SAMPLE_BAND, 'cell-n28-700 must exist in SPECTRUM_BANDS');

const SAMPLE_INPUT = {
  txPoint: { lat: -5.36451, lon: 105.24344, label: 'Unila' },
  rxPoint: { lat: -5.42922, lon: 105.15538, label: '-1+1+cmd|calc!A0' },
  bandId: SAMPLE_BAND.id,
  freqMHz: 748,
  txPowerDbm: 20,
  txAntennaGainDbi: 34,
  rxAntennaGainDbi: 34,
  txCableLossDb: 1.5,
  rxCableLossDb: 1.5,
  bandwidthMHz: 28,
  rxSensitivityDbm: -74,
  txTowerHeightM: 32,
  rxTowerHeightM: 25,
  rainRateMmHr: 0,
};

describe('exportReport CSV safety and numeric preservation', () => {
  it('preserves negative numeric strings while escaping formula-injection text', () => {
    const result = calculateLinkBudget(SAMPLE_INPUT, [], [], SAMPLE_BAND);
    const csv = buildLinkReportCsv({
      band: SAMPLE_BAND,
      input: SAMPLE_INPUT,
      result,
      terrainProfile: [
        {
          distanceKm: 0,
          lat: -5.36451,
          lon: 105.24344,
          groundElevationM: 120,
        },
      ],
      obstacles: [
        {
          id: 'obs-1',
          name: '=HYPERLINK("https://example.com")',
          distanceKm: 3.5,
          heightM: 18,
        },
      ],
      exportedAt: '2026-12-30T00:00:00.000Z',
    });

    assert.match(csv, /Sensitivitas Rx,-74\.00,dBm/);
    assert.match(csv, /0,0\.0000,-5\.364510,105\.243440,120\.0|1,0\.0000,-5\.364510,105\.243440,120\.0/);
    assert.ok(csv.includes("'-1+1+cmd|calc!A0"));
    assert.ok(csv.includes('"\'=HYPERLINK(""https://example.com"")"'));
  });
});

describe('exportReport JSON schema validation', () => {
  it('round-trips a valid serialized project', () => {
    const raw = serializeProjectJson(
      {
        input: SAMPLE_INPUT,
        rainPreset: 'clear',
        obstacles: [],
        terrainProfile: [],
      },
      '2026-12-30T00:00:00.000Z',
    );
    const parsed = parseProjectJson(raw);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.data.data.input.freqMHz, 748);
    }
  });

  it('rejects terrainProfile arrays exceeding 500 samples', () => {
    const oversizedProfile = Array.from({ length: 501 }, (_, idx) => ({
      distanceKm: idx * 0.1,
      lat: -5.3,
      lon: 105.2,
      groundElevationM: 100,
    }));
    const raw = serializeProjectJson(
      {
        input: SAMPLE_INPUT,
        rainPreset: 'clear',
        obstacles: [],
        terrainProfile: oversizedProfile,
      },
      '2026-12-30T00:00:00.000Z',
    );
    const parsed = parseProjectJson(raw);
    assert.equal(parsed.ok, false);
    if (!parsed.ok) {
      assert.match(parsed.error, /500/);
    }
  });
});
