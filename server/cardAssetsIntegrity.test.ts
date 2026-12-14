import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { cards } from '../src/arcana/cards';

test('All 78 Tarot card image paths map to valid non-corrupt RIFF/WEBP files in public/cards/ (and dist/cards/ when built)', () => {
  assert.equal(cards.length, 78, `Expected exactly 78 cards, got ${cards.length}`);

  const distCardsDir = path.resolve(process.cwd(), 'dist/cards');
  const checkDist = fs.existsSync(distCardsDir);

  for (let i = 0; i < 78; i += 1) {
    const c = cards[i];
    assert.equal(c.id, i);
    assert.equal(c.image, `/cards/${i}.webp`);

    const pubPath = path.resolve(process.cwd(), 'public/cards', `${i}.webp`);
    assert.equal(fs.existsSync(pubPath), true, `Missing public card asset: ${pubPath}`);

    const buf = fs.readFileSync(pubPath);
    assert.ok(buf.byteLength >= 4000, `Card ${i}.webp unexpectedly small (${buf.byteLength} bytes)`);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF', `Card ${i}.webp invalid RIFF header`);
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP', `Card ${i}.webp invalid WEBP signature`);

    if (checkDist) {
      const distPath = path.resolve(distCardsDir, `${i}.webp`);
      assert.equal(fs.existsSync(distPath), true, `Missing dist card asset: ${distPath}`);
      const distStat = fs.statSync(distPath);
      assert.equal(distStat.size, buf.byteLength, `dist/cards/${i}.webp size mismatch with public/cards/${i}.webp`);
    }
  }

  const backPub = path.resolve(process.cwd(), 'public/back.png');
  assert.equal(fs.existsSync(backPub), true, 'Missing public/back.png');
  const backBuf = fs.readFileSync(backPub);
  // PNG magic header: 89 50 4E 47
  assert.equal(backBuf[0], 0x89);
  assert.equal(backBuf[1], 0x50);
  assert.equal(backBuf[2], 0x4e);
  assert.equal(backBuf[3], 0x47);
});
