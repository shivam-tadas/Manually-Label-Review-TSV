import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTSV, serializeTSV, computeStats } from '../src/tsv.js';

const SAMPLE = [
  'app_name\tpackage_name\treview_id\tuser_name\trating\tthumbs_up\tapp_version\ttimestamp\treview_text\tmanual_label',
  'Spotify\tcom.spotify.music\t163eb765\tScott\t5\t8496\t9.1.88.2204\t2026-10-02T21:41:49\tBest music streaming app\t',
  'Spotify\tcom.spotify.music\t8ae1b45f\tA Google user\t2\t1990\t9.0.10.415\t2025-01-22T20:13:52\tCrashes frequently\tnegative',
  'Spotify\tcom.spotify.music\t07cc341f\tgary johnson\t2\t1369\t9.0.34.593\t2025-04-20T07:32:29\tMissing trailing tab',
].join('\n') + '\n';

test('parseTSV parses headers, rows, and missing trailing columns', () => {
  const parsed = parseTSV(SAMPLE);
  assert.equal(parsed.headers.length, 10);
  assert.equal(parsed.labelColumn, 'manual_label');
  assert.equal(parsed.rows.length, 3);
  assert.equal(parsed.rows[0].manual_label, '');
  assert.equal(parsed.rows[1].manual_label, 'negative');
  assert.equal(parsed.rows[2].manual_label, '');
  assert.equal(parsed.rows[2].user_name, 'gary johnson');
});

test('serializeTSV preserves structure and updates labels', () => {
  const parsed = parseTSV(SAMPLE);
  parsed.rows[0].manual_label = 'positive';
  parsed.rows[2].manual_label = 'neutral';

  const output = serializeTSV(parsed);
  const reparsed = parseTSV(output);

  assert.equal(reparsed.rows[0].manual_label, 'positive');
  assert.equal(reparsed.rows[1].manual_label, 'negative');
  assert.equal(reparsed.rows[2].manual_label, 'neutral');
  assert.equal(output.endsWith('\n'), true);
});

test('computeStats returns accurate counts and percentage', () => {
  const parsed = parseTSV(SAMPLE);
  const stats = computeStats(parsed.rows, parsed.labelColumn);
  assert.deepEqual(stats, {
    total: 3,
    labeled: 1,
    unlabeled: 2,
    positive: 0,
    negative: 1,
    neutral: 0,
    percent: 33,
  });
});
