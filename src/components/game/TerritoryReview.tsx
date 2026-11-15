'use client';
import { useEffect } from 'react';
import { ChevronRight, SkipForward } from 'lucide-react';
import { nextReview, useGame } from '@/store/game';
import { useUI } from '@/store/ui';
import { useT, useLang } from '@/i18n';
import { Flag } from '@/components/ui';
import { useCountryName } from './hooks';

/**
 * Tur sonu toprak değişimi (Age of History 2 gibi): kamera kaybedilen ve ele geçirilen bölgelere sırayla gider,
 * bölge yanıp söner. Boşluk ile sıradakine geçilir, Esc ile hepsi atlanır.
 */
export default function TerritoryReview() {
  const t = useT();
  const lang = useLang();
  const review = useGame((s) => s.review);
  const idx = useGame((s) => s.reviewIdx);
  const state = useGame((s) => s.state);
  const world = useGame((s) => s.world);
  const name = useCountryName();
  const cur = review[idx];
  useEffect(() => {
    if (!cur || !world) return;
    useUI.getState().focusOn(world.x[cur.province], world.y[cur.province], 1.6);
  }, [cur, world]);
  if (!cur || !state || !world) return null;
  const wp = world.data.provinces[cur.province];
  const pname = state.provinceNames?.[cur.province] ?? (lang === 'en' ? wp.nameEn : wp.name);
  const lostCount = review.filter((r) => !r.gained).length;
  return (
    <div className="absolute bottom-14 left-1/2 z-30 w-[min(26rem,calc(100%-1rem))] -translate-x-1/2 rounded border-2 bg-panel/95 px-3 py-2 shadow-2xl md:bottom-16" style={{ borderColor: cur.gained ? 'var(--color-good)' : 'var(--color-danger)' }} data-testid="territory-review">
      <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.15em] text-muted">
        <span>{t('review.title')}</span>
        <span className="tabular">
          {idx + 1} / {review.length}
          {lostCount > 0 && <span className="ml-2 text-danger">▼ {lostCount}</span>}
          {review.length - lostCount > 0 && <span className="ml-1 text-good">▲ {review.length - lostCount}</span>}
        </span>
      </div>
      <div className="mt-1 flex items-center gap-2">
        <Flag code={state.countries[cur.other]?.flag ?? 'x-unknown'} className="h-5" />
        <div className="min-w-0 flex-1">
          <div className={`font-display text-lg ${cur.gained ? 'text-good' : 'text-danger'}`}>{pname}</div>
          <div className="text-xs text-ink-2">{t(cur.gained ? 'review.gained' : 'review.lost', { country: name(cur.other) })}</div>
        </div>
      </div>
      <div className="mt-2 flex gap-1.5">
        <button type="button" onClick={() => nextReview()} className="flex flex-1 items-center justify-center gap-1 rounded border border-gold-2 bg-gold/90 px-2 py-1.5 text-sm font-semibold text-[#1a1408] hover:bg-gold">
          {idx + 1 < review.length ? t('review.next') : t('review.done')} <ChevronRight size={15} />
        </button>
        <button type="button" onClick={() => nextReview(true)} className="flex items-center gap-1 rounded border border-line-2 px-2 py-1.5 text-xs text-muted hover:text-ink" title="Esc">
          <SkipForward size={14} /> {t('review.skip')}
        </button>
      </div>
    </div>
  );
}
