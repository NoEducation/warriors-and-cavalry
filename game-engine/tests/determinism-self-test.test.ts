import { describe, expect, it } from 'vitest';
import { playSelfTest, runSelfTest, SELF_TEST, SELF_TEST_EXPECTED } from '../src/game/determinism-self-test';
import { isSelfTestPage, selfTestText } from '../src/game/self-test-page';
import { ObjectKind } from '../src/sim/object-kind';

describe('determinism self-test', () => {
  it('computes the pinned checksum', () => {
    const result = runSelfTest(() => 0);
    console.info(`self-test final checksum ${result.final}`);
    expect(result.checksums.map((report) => report.tick)).toEqual(Array.from({ length: 10 }, (_, i) => (i + 1) * SELF_TEST.reportEvery));
    expect(result.final).toBe(SELF_TEST_EXPECTED);
  }, 120_000);

  it('really plays: both slots build a Barracks and train soldiers', () => {
    const { world, mostSoldiers } = playSelfTest();
    for (const slot of [0, 1]) {
      expect([...world.objects()].some((o) => o.kind === ObjectKind.Barracks && o.owner === slot), `barracks of ${slot}`).toBe(true);
      expect(mostSoldiers[slot], `soldiers of ${slot}`).toBeGreaterThan(0);
    }
  }, 120_000);
});

describe('selfTestText', () => {
  it('says whether a run matches Node', () => {
    expect(selfTestText(SELF_TEST_EXPECTED, 1234.4)).toBe(`Checksum ${SELF_TEST_EXPECTED} — matches Node. 1234 ms.`);
    expect(selfTestText(5, 10)).toContain(`differs from Node (expected ${SELF_TEST_EXPECTED})`);
  });

  it('recognises the self-test page', () => {
    expect(isSelfTestPage('?selftest')).toBe(true);
    expect(isSelfTestPage('?seed=4&selftest=1')).toBe(true);
    expect(isSelfTestPage('?seed=4')).toBe(false);
  });
});
