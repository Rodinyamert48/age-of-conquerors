import { describe, it, expect } from 'vitest';
import { newModernGame } from './helpers';
import { runCommand } from '@/game/commands';
import { buildingAvailability, createArmy, maxRecruitAmount, recruitAvailability, CAMP_RECRUIT } from '@/game/construction';
import { getMods, provincesOf } from '@/game/ctx';
import { STAR_ODDS } from '@/game/generals';
import { B_ACADEMY, B_CAMP, B_MIL } from '@/game/economy';
import { BUILDING_IDS } from '@/game/types';

const rich = (ctx: ReturnType<typeof newModernGame>) => (ctx.s.countries.TUR.treasury = 1e13);

describe('26.3 — general akademisi', () => {
  it('akademi askerî tesis ister ve ülke başına en fazla 5 tane kurulur', () => {
    const ctx = newModernGame();
    rich(ctx);
    const provs = provincesOf(ctx, 'TUR').sort((a, b) => ctx.s.provinces[b].pop - ctx.s.provinces[a].pop);
    const p = provs[0];
    ctx.s.provinces[p].buildings[B_MIL] = 0;
    expect(buildingAvailability(ctx, 'TUR', p, 'academy').reason).toBe('build.needsBuilding');
    for (const q of provs.slice(0, 5)) {
      ctx.s.provinces[q].buildings[B_MIL] = 3;
      ctx.s.provinces[q].buildings[B_ACADEMY] = 1;
    }
    const sixth = provs[5];
    ctx.s.provinces[sixth].buildings[B_MIL] = 3;
    expect(buildingAvailability(ctx, 'TUR', sixth, 'academy').reason).toBe('build.perCountry');
    // Var olan akademinin seviyesi yükseltilebilir
    expect(buildingAvailability(ctx, 'TUR', provs[0], 'academy').reason).not.toBe('build.perCountry');
  });

  it('akademi seviyesi yükseldikçe ortalama yıldız artar; sınır 15 general', () => {
    const avg = (lv: number) => {
      const ctx = newModernGame({ seed: 7 });
      rich(ctx);
      const cap = ctx.s.countries.TUR.capital;
      ctx.s.provinces[cap].buildings[B_ACADEMY] = lv;
      let sum = 0;
      for (let i = 0; i < 15; i++) {
        const r = runCommand(ctx, { type: 'hireGeneral' });
        expect(r.ok).toBe(true);
        sum += (r.data as { level: number }).level;
      }
      expect(runCommand(ctx, { type: 'hireGeneral' }).error).toBe('general.limit');
      const levels = ctx.s.countries.TUR.generals!.map((g) => g.level);
      expect(Math.min(...levels)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...levels)).toBeLessThanOrEqual(5);
      return sum / 15;
    };
    const exp = (lv: number) => STAR_ODDS[lv].reduce((a, w, i) => a + w * (i + 1), 0) / 100;
    expect(exp(3)).toBeGreaterThan(exp(2));
    expect(exp(2)).toBeGreaterThan(exp(1));
    expect(avg(3)).toBeGreaterThan(avg(1));
  });

  it('otomatik atama boştaki generalleri komutansız ordulara dağıtır', () => {
    const ctx = newModernGame();
    rich(ctx);
    const cap = ctx.s.countries.TUR.capital;
    ctx.s.provinces[cap].buildings[B_ACADEMY] = 3;
    for (let i = 0; i < 3; i++) createArmy(ctx, 'TUR', cap, { infantry: 10000 + i * 1000 });
    for (let i = 0; i < 4; i++) runCommand(ctx, { type: 'hireGeneral' });
    const r = runCommand(ctx, { type: 'autoAssignGenerals' });
    expect(r.ok).toBe(true);
    const armies = Object.values(ctx.s.armies).filter((a) => a.owner === 'TUR' && !a.isNavy).length;
    const assigned = ctx.s.countries.TUR.generals!.filter((g) => g.army).length;
    expect(assigned).toBe(Math.min(4, armies));
    // en yüksek yıldızlı general en büyük orduda
    const best = [...ctx.s.countries.TUR.generals!].sort((a, b) => b.level - a.level)[0];
    if (best.army) {
      const biggest = Object.values(ctx.s.armies).filter((a) => a.owner === 'TUR' && !a.isNavy).sort((a, b) => b.units.infantry - a.units.infantry)[0];
      expect(best.army).toBe(biggest.id);
    }
  });
});

describe('26.3 — özel askerî kamp', () => {
  it('kamp seviyesi tek seferde basılabilecek askeri 30 B / 50 B / 100 B yapar; kurmak zordur', () => {
    const ctx = newModernGame();
    const p = provincesOf(ctx, 'TUR').sort((a, b) => ctx.s.provinces[a].pop - ctx.s.provinces[b].pop)[0];
    const ps = ctx.s.provinces[p];
    ps.buildings[B_MIL] = 0;
    expect(BUILDING_IDS).toContain('camp');
    // askerî tesis olmadan kurulamaz
    expect(['build.needsBuilding', 'build.needsPop']).toContain(buildingAvailability(ctx, 'TUR', p, 'camp').reason);
    const base = maxRecruitAmount(ctx, p, 'infantry');
    for (const lv of [1, 2, 3]) {
      ps.buildings[B_CAMP] = lv;
      expect(maxRecruitAmount(ctx, p, 'infantry')).toBe(Math.max(base, CAMP_RECRUIT[lv]));
    }
    rich(ctx);
    ctx.s.countries.TUR.manpower = 1e9;
    ps.unrest = 0;
    expect(recruitAvailability(ctx, 'TUR', p, 'infantry', 100_000).ok).toBe(true);
    expect(CAMP_RECRUIT).toEqual([20_000, 30_000, 50_000, 100_000]);
  });
});

describe('26.3 — vergi altında araştırma, mülteciler, yatırımlar', () => {
  it('mülteci politikası nüfus artışını yükseltir ve bütçeye maliyet ekler', () => {
    const ctx = newModernGame();
    const g0 = getMods(ctx, 'TUR').popGrowth;
    const pol0 = ctx.s.countries.TUR.budget.policies;
    expect(runCommand(ctx, { type: 'setPolicy', policy: 'refugees', level: 4 }).ok).toBe(true);
    expect(getMods(ctx, 'TUR').popGrowth).toBeGreaterThan(g0);
    expect(ctx.s.countries.TUR.budget.policies).toBeGreaterThan(pol0);
  });

  it('araştırma ve yatırım politikaları araştırma hızını ve ekonomik büyümeyi artırır', () => {
    const ctx = newModernGame();
    const r0 = getMods(ctx, 'TUR').researchSpeed;
    const d0 = getMods(ctx, 'TUR').development;
    runCommand(ctx, { type: 'setPolicy', policy: 'education', level: 4 });
    runCommand(ctx, { type: 'setPolicy', policy: 'development', level: 4 });
    expect(getMods(ctx, 'TUR').researchSpeed).toBeGreaterThan(r0);
    expect(getMods(ctx, 'TUR').development).toBeGreaterThan(d0);
  });
});

describe('26.3 — tur sonu toprak değişimi', () => {
  it('kaybedilen ve ele geçirilen bölgeler bulunur; kayıplar önce gelir', async () => {
    const { territoryChanges } = await import('@/store/game');
    const ctx = newModernGame();
    const prev = JSON.parse(JSON.stringify(ctx.s)) as typeof ctx.s;
    const mine = provincesOf(ctx, 'TUR');
    const syr = provincesOf(ctx, 'SYR');
    const next = JSON.parse(JSON.stringify(ctx.s)) as typeof ctx.s;
    next.provinces[mine[0]].controller = 'SYR';
    next.provinces[mine[1]].controller = 'GRC';
    next.provinces[syr[0]].controller = 'TUR';
    const list = territoryChanges(prev, next);
    expect(list).toHaveLength(3);
    expect(list[0].gained).toBe(false);
    expect(list[1].gained).toBe(false);
    expect(list[2]).toEqual({ province: syr[0], gained: true, other: 'SYR' });
    expect(list.find((x) => x.province === mine[0])?.other).toBe('SYR');
  });
});
