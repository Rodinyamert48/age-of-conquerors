'use client';
import { useMemo, useState } from 'react';
import { Anchor, Hammer, Shield, Swords, X } from 'lucide-react';
import { useGame } from '@/store/game';
import { useUI } from '@/store/ui';
import { useT, useLang } from '@/i18n';
import { Bar, Button, Collapsible, Flag, SectionTitle, Stat, useConfirm, useToasts } from '@/components/ui';
import { useCommand, useReadCtx, useCountryName } from '../hooks';
import { BUILDING_IDS, type BuildingId } from '@/game/types';
import { BUILDING_DEFS } from '@/game/defs/buildings';
import { buildingAvailability, CAMP_RECRUIT, maxRecruitAmount, recruitAvailability } from '@/game/construction';
import { B_ACADEMY, B_CAMP } from '@/game/economy';
import { generalCost } from '@/game/generals';
import { UNIT_DEFS } from '@/game/defs/units';
import { TERRAIN_DEFS } from '@/game/defs/terrain';
import { provinceMonthlyIncome } from '@/game/selectors';
import { supplyLimit } from '@/game/movement';
import { armiesAt } from '@/game/ctx';
import { armySize, fortLevel, REBEL_TAG } from '@/game/query';
import { assaultChance } from '@/game/siege';
import { canNuke } from '@/game/nuclear';
import { formatCompact, formatInt, formatMoney, formatPercent } from '@/lib/format';
import { provinceOutput } from '@/game/economy';
import { ASSIMILATION_DAYS, assimilationCost, canAssimilate } from '@/game/assimilation';
import { cultureOf, foreignFaith, moveCapitalCost, religionOf } from '@/game/society';

export default function ProvincePanel({ id }: { id: number }) {
  const t = useT();
  const lang = useLang();
  const state = useGame((s) => s.state);
  const ctx = useReadCtx();
  const ui = useUI();
  const cmd = useCommand();
  const name = useCountryName();
  const ask = useConfirm((s) => s.ask);
  const [cedeTo, setCedeTo] = useState('');
  if (!state || !ctx || id < 0 || id >= ctx.w.P) return null;
  const wp = ctx.w.data.provinces[id];
  const ps = state.provinces[id];
  const me = state.player;
  const owner = state.countries[ps.owner];
  const mine = ps.owner === me;
  const controlled = ps.controller === me;
  const terr = ctx.w.terrain[id];
  const armies = armiesAt(ctx, id);
  const fort = fortLevel(ctx, id);
  const income = provinceMonthlyIncome(ctx, id);
  const supply = supplyLimit(ctx, id, me);
  const assault = ps.siege?.by === me ? assaultChance(ctx, id) : null;

  return (
    <div className="text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted">{t('province.title')}</div>
          <h2 className="truncate font-display text-xl text-ink">{state.provinceNames?.[id] ?? (lang === 'en' ? wp.nameEn : wp.name)}</h2>
        </div>
        {ps.owner !== REBEL_TAG && owner && (
          <button type="button" onClick={() => ui.openRight({ kind: 'country', tag: ps.owner })} className="flex shrink-0 items-center gap-1.5 rounded border border-line-2 px-2 py-1 hover:border-gold-2">
            <Flag code={owner.flag} className="h-4" />
            <span className="max-w-[110px] truncate text-xs text-ink-2">{name(ps.owner)}</span>
          </button>
        )}
      </div>
      {ps.controller !== ps.owner ? (
        <div className="mt-1 flex items-center gap-1.5 rounded bg-danger/15 px-2 py-1 text-xs text-[#f3c2bc]">
          <Flag code={state.countries[ps.controller]?.flag ?? 'x-rebels'} className="h-3" />
          {t('province.occupied', { country: name(ps.controller) })}
        </div>
      ) : null}
      {ps.siege && (
        <div className="mt-2 rounded border border-warn/40 bg-warn/10 p-2 text-xs">
          <div className="text-warn">{t('province.siege', { country: name(ps.siege.by), progress: Math.round(ps.siege.progress * 100) })}</div>
          <Bar value={ps.siege.progress} color="bg-warn" className="mt-1" />
          {assault && (
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="text-muted">{t('province.assaultInfo', { chance: Math.round(assault.chance * 100), casualties: formatInt(assault.casualties, lang) })}</span>
              <Button size="sm" variant="danger" onClick={() => cmd({ type: 'assault', province: id })}>
                <Swords size={13} /> {t('province.assault')}
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded border border-line bg-panel-2 px-1 py-1.5">
          <div className="text-[10px] uppercase tracking-wide text-muted">{t('province.population')}</div>
          <div className="tabular text-[15px] text-ink">{formatCompact(ps.pop, lang)}</div>
        </div>
        <div className="rounded border border-line bg-panel-2 px-1 py-1.5">
          <div className="text-[10px] uppercase tracking-wide text-muted">{mine ? t('simple.incomeMonth') : t('province.output')}</div>
          <div className={`tabular text-[15px] ${mine ? 'text-good' : 'text-ink'}`}>{formatMoney(mine ? income : provinceOutput(ctx, id), lang)}</div>
        </div>
        <div className="rounded border border-line bg-panel-2 px-1 py-1.5">
          <div className="text-[10px] uppercase tracking-wide text-muted">{t('province.unrest')}</div>
          <div className={`tabular text-[15px] ${ps.unrest > 60 ? 'text-danger' : ps.unrest > 30 ? 'text-warn' : 'text-good'}`}>{Math.round(ps.unrest)}</div>
        </div>
      </div>
      <div className="mt-1 text-xs text-muted">
        {t(`terrain.${terr}`)} · {t('province.defense')} +{formatPercent(TERRAIN_DEFS[terr].defense + fort * 0.15, lang)}
        {wp.coastal && <Anchor size={12} className="ml-1 inline text-info" />}
      </div>

      {armies.length > 0 && <SectionTitle>{t('province.armies')}</SectionTitle>}
      {armies.map((a) => (
        <button
          type="button"
          key={a.id}
          onClick={() => ui.selectArmies([a.id])}
          className="mb-1 flex w-full items-center justify-between rounded border border-line bg-panel-2 px-2 py-1 text-left text-xs hover:border-line-2"
        >
          <span className="flex items-center gap-1.5">
            <Flag code={state.countries[a.owner]?.flag ?? 'x-rebels'} className="h-3" />
            {a.isNavy ? <Anchor size={12} /> : <Shield size={12} />} {a.name}
          </span>
          <span className="tabular text-ink-2">{state.rules.fogOfWar && a.owner !== me ? '?' : formatInt(armySize(a), lang)}</span>
        </button>
      ))}

      {mine && controlled && <Buildings id={id} />}
      {mine && controlled && (
        <>
          <SectionTitle>{t('province.recruitment')}</SectionTitle>
          <QuickRecruit id={id} />
          {ps.recruits.length > 0 && (
            <div className="mt-2">
              <div className="text-xs text-muted">{t('province.recruitQueue')}</div>
              {ps.recruits.map((r, i) => (
                <div key={i} className="mt-1 rounded bg-panel-2 px-2 py-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span>
                      {formatInt(r.amount, lang)} {t(`unit.${r.unit}`)}
                    </span>
                    <button type="button" className="text-muted hover:text-danger" onClick={() => cmd({ type: 'cancelRecruit', province: id, index: i })} aria-label={t('province.cancel')}>
                      <X size={13} />
                    </button>
                  </div>
                  <Bar value={r.totalDays - r.daysLeft} max={r.totalDays} className="mt-1" />
                  <div className="mt-0.5 text-right text-muted">{t('common.days', { n: Math.ceil(r.daysLeft) })}</div>
                </div>
              ))}
            </div>
          )}
        </>
      )}


      <Collapsible title={t('simple.details')}>
      {wp.city && <Stat label={t('province.city')} value={`${lang === 'en' ? wp.city.nameEn : wp.city.name}${wp.city.capital ? ' ★' : ''}`} />}
      <Stat label={t('province.population')} value={formatCompact(ps.pop, lang)} />
      <Stat label={t('province.output')} value={formatMoney(provinceOutput(ctx, id), lang)} />
      {mine && <Stat label={t('province.income')} value={formatMoney(income, lang)} tone="good" />}
      <Stat label={t('province.terrain')} value={t(`terrain.${terr}`)} />
      <Stat label={t('province.defense')} value={`+${formatPercent(TERRAIN_DEFS[terr].defense + fort * 0.15, lang)}`} />
      <Stat label={t('province.fort')} value={fort} />
      <Stat label={t('province.supply')} value={`${formatCompact(supply, lang)} ${t('unit.soldiers')}`} />
      <Stat label={wp.coastal ? t('province.coastal') : t('province.landlocked')} value={wp.coastal ? <Anchor size={13} className="inline text-info" /> : '—'} />
      <div className="mt-1">
        <div className="flex justify-between text-[13px]">
          <span className="text-muted">{t('province.unrest')}</span>
          <span className="tabular">{Math.round(ps.unrest)}</span>
        </div>
        <Bar value={ps.unrest} max={100} color={ps.unrest > 60 ? 'bg-danger' : ps.unrest > 30 ? 'bg-warn' : 'bg-good'} />
      </div>
      {mine && !ps.cores.includes(me) && (
        <div className="mt-1.5 rounded border border-line bg-panel-2 px-2 py-1.5 text-xs">
          {ps.assimilating !== undefined ? (
            <>
              <div className="flex justify-between">
                <span className="text-muted">{t('assimilate.progress')}</span>
                <span className="tabular">{Math.max(0, Math.round((1 - ps.assimilating / ASSIMILATION_DAYS) * 100))}%</span>
              </div>
              <Bar value={ASSIMILATION_DAYS - ps.assimilating} max={ASSIMILATION_DAYS} className="mt-1" />
            </>
          ) : (
            <>
              <div className="text-muted">{t('assimilate.hint')}</div>
              <Button size="sm" className="mt-1" disabled={!canAssimilate(ctx, me, id).ok} onClick={() => cmd({ type: 'assimilate', province: id })}>
                {t('assimilate.start')} ({formatMoney(assimilationCost(ctx, id), lang)})
              </Button>
            </>
          )}
        </div>
      )}
      <Stat label={t('society.culture')} value={name(cultureOf(ctx, id))} tone={cultureOf(ctx, id) !== ps.owner && !ps.cores.includes(ps.owner) ? 'warn' : undefined} />
      <Stat label={t('society.religion')} value={t(`religion.${religionOf(cultureOf(ctx, id))}`)} tone={foreignFaith(ctx, id) ? 'warn' : undefined} hint={foreignFaith(ctx, id) ? t('society.foreignFaith') : undefined} />
      {mine && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          <Button
            size="sm"
            onClick={() => {
              const v = window.prompt(t('society.renamePrompt'), state.provinceNames?.[id] ?? wp.name);
              if (v !== null) cmd({ type: 'renameProvince', province: id, name: v });
            }}
          >
            {t('society.rename')}
          </Button>
          {state.countries[me].capital !== id && ps.cores.includes(me) && (
            <Button
              size="sm"
              onClick={async () => {
                const ok = await ask({ title: t('society.moveCapital'), body: t('society.moveCapitalBody', { cost: formatMoney(moveCapitalCost(ctx, me), lang) }), confirmLabel: t('common.confirm'), cancelLabel: t('common.cancel') });
                if (ok) cmd({ type: 'moveCapital', province: id }, t('diplo.done'));
              }}
            >
              {t('society.moveCapital')}
            </Button>
          )}
        </div>
      )}
      <div className="mt-1.5 flex flex-wrap items-center gap-1 text-xs">
        <span className="text-muted">{t('province.cores')}:</span>
        {ps.cores.map((c) => (
          <span key={c} className="inline-flex items-center gap-1 rounded bg-panel-2 px-1.5 py-0.5">
            <Flag code={state.countries[c]?.flag ?? 'x-unknown'} className="h-2.5" />
            {name(c)}
          </span>
        ))}
      </div>
      <div className="mt-1.5 text-xs text-muted">
        {t('province.resources')}: {t('resource.food')} {wp.res[0]} · {t('resource.iron')} {wp.res[1]} · {t('resource.coal')} {wp.res[2]} · {t('resource.timber')} {wp.res[3]}
      </div>

      </Collapsible>

      {/* Nükleer saldırı */}
      {!mine && (state.countries[me].nukes ?? 0) > 0 && canNuke(ctx, me, id).ok && (
        <div className="mt-2">
          <Button
            variant="danger"
            className="w-full"
            onClick={async () => {
              const ok = await ask({
                title: t('nuke.launchTitle'),
                body: t('nuke.launchBody', { province: lang === 'en' ? wp.nameEn : wp.name }),
                confirmLabel: t('nuke.launch'),
                cancelLabel: t('common.cancel'),
                danger: true,
              });
              if (ok) cmd({ type: 'launchNuke', province: id });
            }}
          >
            ☢ {t('nuke.launch')} ({state.countries[me].nukes})
          </Button>
        </div>
      )}

      {/* Toprak işlemleri */}
      {!mine && ps.owner !== REBEL_TAG && owner?.alive && (
        <>
          <SectionTitle>{t('country.actions')}</SectionTitle>
          <div className="flex flex-wrap gap-1.5">
            <Button
              size="sm"
              disabled={state.countries[me].claims.includes(id)}
              onClick={() => cmd({ type: 'diplomacy', action: 'claim', target: ps.owner, province: id }, t('diplo.done'))}
              title={t('action.claim.desc')}
            >
              {t('province.makeClaim')}
            </Button>
            <Button
              size="sm"
              onClick={async () => {
                const r = await cmd({ type: 'diplomacy', action: 'requestProvince', target: ps.owner, province: id });
                const d = r.data as { accepted?: boolean } | undefined;
                if (r.ok) pushToast(d?.accepted ? t('diplo.accepted', { country: name(ps.owner) }) : d?.accepted === false ? t('diplo.declined', { country: name(ps.owner) }) : t('diplo.sent'), d?.accepted ? 'good' : 'info');
              }}
              title={t('action.requestProvince.desc')}
            >
              {t('province.requestProvince')}
            </Button>
          </div>
        </>
      )}
      {mine && controlled && state.countries[me].capital !== id && (
        <Collapsible title={t('action.cedeProvince')}>
          <div className="flex gap-1.5">
            <CedeSelect value={cedeTo} onChange={setCedeTo} />
            <Button
              size="sm"
              variant="danger"
              disabled={!cedeTo}
              onClick={async () => {
                const ok = await ask({
                  title: t('action.cedeProvince'),
                  body: `${lang === 'en' ? wp.nameEn : wp.name} → ${name(cedeTo)}`,
                  confirmLabel: t('common.confirm'),
                  cancelLabel: t('common.cancel'),
                  danger: true,
                });
                if (ok) cmd({ type: 'diplomacy', action: 'cedeProvince', target: cedeTo, province: id }, t('diplo.done'));
              }}
            >
              {t('common.apply')}
            </Button>
          </div>
        </Collapsible>
      )}
    </div>
  );
}

function pushToast(text: string, tone: 'good' | 'bad' | 'info') {
  useToasts.getState().push(text, tone);
}

function CedeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const state = useGame((s) => s.state);
  const name = useCountryName();
  const t = useT();
  const opts = useMemo(
    () =>
      state
        ? Object.values(state.countries)
            .filter((c) => c.alive && c.tag !== state.player && c.tag !== REBEL_TAG && !c.rebelMovement)
            .sort((a, b) => name(a.tag).localeCompare(name(b.tag)))
        : [],
    [state, name],
  );
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="min-w-0 flex-1 rounded border border-line-2 bg-bg-2 px-1.5 py-1 text-xs">
      <option value="">{t('common.select')}…</option>
      {opts.map((c) => (
        <option key={c.tag} value={c.tag}>
          {name(c.tag)}
        </option>
      ))}
    </select>
  );
}

function Buildings({ id }: { id: number }) {
  const t = useT();
  const lang = useLang();
  const state = useGame((s) => s.state)!;
  const ctx = useReadCtx()!;
  const cmd = useCommand();
  const ps = state.provinces[id];
  const me = state.player;
  return (
    <>
      <SectionTitle>{t('province.buildings')}</SectionTitle>
      {ps.construction && (
        <div className="mb-2 rounded border border-gold-2/50 bg-gold/10 p-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-gold-soft">{t('province.building', { building: t(`building.${ps.construction.building}`), level: ps.construction.level, days: Math.ceil(ps.construction.daysLeft) })}</span>
            <button type="button" onClick={() => cmd({ type: 'cancelBuild', province: id })} className="text-muted hover:text-danger" aria-label={t('province.cancel')}>
              <X size={13} />
            </button>
          </div>
          <Bar value={ps.construction.totalDays - ps.construction.daysLeft} max={ps.construction.totalDays} className="mt-1" />
        </div>
      )}
      <div className="grid grid-cols-2 gap-1">
        {BUILDING_IDS.map((b, idx) => {
          const lvl = ps.buildings[idx];
          const def = BUILDING_DEFS[b as BuildingId];
          const av = buildingAvailability(ctx, me, id, b);
          const max = lvl >= def.maxLevel;
          const hidden = !max && !av.ok && (av.reason === 'build.needsCoast' || av.reason === 'build.badTerrain');
          if (hidden) return null;
          return (
            <button
              type="button"
              key={b}
              disabled={max || !av.ok}
              onClick={() => cmd({ type: 'build', province: id, building: b })}
              title={`${t(`building.${b}.desc`)}${!max && !av.ok && av.reason ? `\n${t(av.reason, av.reasonParams)}` : ''}`}
              className={`rounded border px-2 py-1.5 text-left transition-colors ${max ? 'border-line/60 bg-panel-2/50' : av.ok ? 'border-line-2 bg-panel-2 hover:border-gold-2 hover:bg-panel-3' : 'border-line/60 bg-panel-2/50 opacity-60'}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1 truncate text-[12px] text-ink">
                  {!max && av.ok && <Hammer size={11} className="shrink-0 text-gold" />}
                  {t(`building.${b}`)}
                </span>
                <span className="flex shrink-0 gap-0.5">
                  {Array.from({ length: def.maxLevel }, (_, i) => (
                    <span key={i} className={`h-1.5 w-2 rounded-sm ${i < lvl ? 'bg-gold' : 'bg-line-2'}`} />
                  ))}
                </span>
              </div>
              <div className="mt-0.5 truncate text-[10.5px] text-muted">
                {max ? t('province.maxLevel') : av.ok || av.reason === 'err.noMoney' ? `${formatMoney(av.cost, lang)} · ${t('common.days', { n: av.days })}` : t(av.reason ?? 'err.unknown', av.reasonParams)}
              </div>
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Tek tıkla piyade toplama (en sık yapılan iş); diğer birlik türleri katlanır bölümde */
function QuickRecruit({ id }: { id: number }) {
  const t = useT();
  const lang = useLang();
  const state = useGame((s) => s.state)!;
  const ctx = useReadCtx()!;
  const cmd = useCommand();
  const push = useToasts((s) => s.push);
  const me = state.player;
  const max = maxRecruitAmount(ctx, id, 'infantry');
  const camp = state.provinces[id].buildings[B_CAMP] ?? 0;
  // Özel askerî kamp: 30 B / 50 B / 100 B'lik toplu asker basma düğmesi eklenir
  const presets = [5000, 10000, 20000, ...(camp > 0 ? [CAMP_RECRUIT[camp]] : [])].filter((n) => n <= max);
  if (!presets.length) presets.push(max);
  const info = recruitAvailability(ctx, me, id, 'infantry', presets[0]);
  return (
    <div>
      <div className={`grid gap-1 ${presets.length > 3 ? 'grid-cols-2' : 'grid-cols-3'}`}>
        {presets.map((n) => {
          const av = recruitAvailability(ctx, me, id, 'infantry', n);
          return (
            <Button
              key={n}
              size="sm"
              variant={av.ok ? 'primary' : 'secondary'}
              disabled={!av.ok}
              title={av.ok || av.reason === 'err.noMoney' ? t('province.recruitInfo', { cost: formatMoney(av.cost, lang), manpower: formatInt(n * UNIT_DEFS.infantry.manpower, lang), days: av.days }) : t(av.reason ?? 'err.unknown', av.reasonParams)}
              onClick={() => cmd({ type: 'recruit', province: id, unit: 'infantry', amount: n })}
            >
              +{formatCompact(n, lang, 0)} {t('unit.infantry')}
            </Button>
          );
        })}
      </div>
      {camp > 0 && <div className="mt-1 text-[11px] text-gold-soft">{t('camp.active', { level: camp, n: formatCompact(CAMP_RECRUIT[camp], lang, 0) })}</div>}
      {(state.provinces[id].buildings[B_ACADEMY] ?? 0) > 0 && (
        <Button
          size="sm"
          className="mt-1.5 w-full"
          onClick={async () => {
            const r = await cmd({ type: 'hireGeneral', province: id });
            if (r.ok) push(t('general.trained', { stars: '★'.repeat((r.data as { level: number }).level) }), 'good');
          }}
        >
          {t('general.train')} ({formatMoney(generalCost(ctx, me), lang)})
        </Button>
      )}
      <div className={`mt-1 text-[11px] ${info.ok ? 'text-muted' : 'text-danger'}`}>
        {info.ok || info.reason === 'err.noMoney'
          ? t('simple.recruitEach', { n: formatCompact(presets[0], lang, 0), cost: formatMoney(info.cost, lang), days: info.days })
          : t(info.reason ?? 'err.unknown', info.reasonParams)}
      </div>
    </div>
  );
}
