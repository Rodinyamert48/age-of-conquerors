'use client';
import { useCallback, useEffect, useMemo } from 'react';
import { useGame } from '@/store/game';
import { useHover, useUI, type LeftTab } from '@/store/ui';
import { useSettings, type KeyAction } from '@/store/settings';
import { useT } from '@/i18n';
import MapCanvas, { type MapClick, type MapHover } from '@/components/map/MapCanvas';
import type { Selection } from '@/components/map/renderer';
import TopBar from './TopBar';
import LeftPanel from './LeftPanel';
import RightPanel from './RightPanel';
import PeaceDialog from './PeaceDialog';
import AdminPanel from './AdminPanel';
import Tutorial from './Tutorial';
import ChatPanel from './ChatPanel';
import PerfOverlay from './PerfOverlay';
import MapTools from './MapTools';
import TurnSummary from './TurnSummary';
import TerritoryReview from './TerritoryReview';
import { nextReview } from '@/store/game';
import { listSaves, readSave } from '@/lib/saves';
import MinisterDialog from './MinisterDialog';
import { GameOverDialog, HoverTooltip, MapModeBar, NotificationLog, PauseMenu } from './Overlays';
import { useCommand, useReadCtx } from './hooks';
import { findPath } from '@/game/movement';
import { MAP_MODES } from '@/components/map/modes';
import { useToasts } from '@/components/ui';

const TAB_KEYS: Partial<Record<KeyAction, LeftTab>> = {
  tabCountry: 'country',
  tabArmies: 'armies',
  tabDiplomacy: 'diplomacy',
  tabEconomy: 'economy',
  tabResearch: 'research',
  tabPolicies: 'policies',
  tabWars: 'wars',
};

export default function GameScreen() {
  const t = useT();
  const world = useGame((s) => s.world);
  const geo = useGame((s) => s.geo);
  const state = useGame((s) => s.state);
  const error = useGame((s) => s.error);
  const ctx = useReadCtx();
  const ui = useUI();
  const cmd = useCommand();
  const push = useToasts((s) => s.push);

  // Hata bildirimi
  useEffect(() => {
    if (error) {
      push(error, 'bad');
      useGame.getState().clearError();
    }
  }, [error, push]);

  // Başlangıçta başkente odaklan
  useEffect(() => {
    if (!state || !ctx) return;
    const cap = state.countries[state.player]?.capital;
    if (cap !== undefined && cap >= 0) ui.focusOn(ctx.w.x[cap], ctx.w.y[cap], 0.5);
    // Okuma bağlamı ilk çizimde henüz hazır olmayabilir: hazır olunca bir kez odaklan
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.player, !!ctx]);

  const issueMove = useCallback(
    async (node: number) => {
      const st = useGame.getState().state;
      if (!st) return;
      const ids = useUI.getState().selectedArmies.filter((id) => st.armies[id]?.owner === st.player);
      if (!ids.length) return;
      let ok = 0;
      for (const id of ids) {
        const a = st.armies[id];
        if (!a.isNavy && node >= (ctx?.w.P ?? 0)) continue;
        const pct = useUI.getState().sendPct;
        const size = Object.values(a.units).reduce((n, v) => n + v, 0);
        const amount = pct < 100 ? Math.max(1, Math.round((size * pct) / 100)) : undefined;
        const r = await useGame.getState().command({ type: 'moveArmy', army: id, target: node, amount });
        if (r.ok) ok++;
        else push(t(r.error ?? 'err.unknown', r.errorParams), 'bad');
      }
      if (ok) useUI.getState().setMoveMode(false);
    },
    [ctx, push, t],
  );

  const onClick = useCallback(
    (c: MapClick) => {
      const st = useGame.getState().state;
      if (!st) return;
      const u = useUI.getState();
      const node = c.province >= 0 ? c.province : c.seaNode;
      const own = u.selectedArmies.filter((id) => st.armies[id]?.owner === st.player);
      // Sağ tık (Age of History 2 gibi): seçili ordular boş bir bölgeye ya da başka orduların
      // bulunduğu yere (düşmansa saldırı) gider
      if (c.button === 2) {
        if (own.length && node >= 0) void issueMove(node);
        return;
      }
      // "Hareket ettir" modu ya da dokunmatik ekran (sağ tık yok): dokunulan yere git
      if (own.length && node >= 0 && !c.battle && (u.moveMode || (c.touch && !c.army && node !== st.armies[own[0]].location))) {
        void issueMove(node);
        return;
      }
      if (c.battle) {
        u.openRight({ kind: 'battle', id: c.battle });
        return;
      }
      if (c.army) {
        if (c.shift) u.toggleArmy(c.army);
        else u.selectArmies([c.army]);
        return;
      }
      if (c.province >= 0) {
        // Sol tık, içinde kendi ordun olan bölgeye: oradaki orduları seç (Age of History 2 gibi)
        const mine = Object.values(st.armies).filter((a) => a.owner === st.player && !a.isNavy && a.location === c.province);
        if (mine.length && !c.ctrl) {
          if (c.shift) {
            for (const a of mine) if (!u.selectedArmies.includes(a.id)) u.toggleArmy(a.id);
          } else {
            u.selectArmies(mine.map((a) => a.id));
          }
          return;
        }
        useUI.setState({ selectedArmies: [], moveMode: false });
        u.openRight({ kind: 'province', id: c.province });
        return;
      }
      u.clearSelection();
    },
    [issueMove],
  );

  const onHover = useCallback((h: MapHover | null) => {
    const cur = useHover.getState().hover;
    if (!h && !cur) return;
    useHover.getState().setHover(h);
  }, []);

  // Rota önizlemesi (seçili ordu varken imleç altındaki hedefe)
  const previewArmy = ui.selectedArmies[0] ?? null;
  // Yalnızca hareket modunda imleç altındaki düğüme abone ol (fare hareketi tüm ekranı yeniden çizdirmesin)
  const watchHover = ui.moveMode && !!previewArmy;
  const hoverNode = useHover((s) => (watchHover && s.hover ? (s.hover.province >= 0 ? s.hover.province : s.hover.seaNode) : -1));
  const previewPath = useMemo(() => {
    if (!ctx || !previewArmy || hoverNode < 0) return null;
    const a = ctx.s.armies[previewArmy];
    if (!a || a.owner !== ctx.s.player || a.battle) return null;
    if (!a.isNavy && hoverNode >= ctx.w.P) return null;
    if (!ui.moveMode) return null;
    return findPath(ctx, a, hoverNode)?.path ?? null;
  }, [ctx, previewArmy, hoverNode, ui.moveMode]);

  const reviewCur = useGame((s) => s.review[s.reviewIdx]);
  const selection: Selection = useMemo(() => {
    const r = ui.right;
    let country: string | null = state?.player ?? null;
    if (r?.kind === 'country') country = r.tag;
    else if (r?.kind === 'province' && state) country = state.provinces[r.id].owner;
    return {
      province: r?.kind === 'province' ? r.id : null,
      country,
      armies: ui.selectedArmies,
      battle: r?.kind === 'battle' ? r.id : null,
      flash: reviewCur ? { province: reviewCur.province, good: reviewCur.gained } : null,
    };
  }, [ui.right, ui.selectedArmies, state, reviewCur]);

  // Klavye kısayolları
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useSettings.getState();
      // Yönetici menüsü: klavyedeki " / é tuşu (Backquote)
      if (e.code === 'Backquote' && !e.repeat) {
        const tg = e.target as HTMLElement | null;
        if (!(tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT'))) {
          e.preventDefault();
          useUI.getState().setAdminOpen(!useUI.getState().adminOpen);
          return;
        }
      }
      // Toprak değişimi gösterimi açıkken Boşluk sıradakine geçer, Esc hepsini atlar (tur bitmez)
      if (useGame.getState().review.length && (e.code === 'Space' || e.code === 'Escape' || e.code === 'Enter')) {
        const tg = e.target as HTMLElement | null;
        if (!(tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT'))) {
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat) nextReview(e.code === 'Escape');
          return;
        }
      }
      if (!s.keyboardShortcuts) return;
      // F9: en son hızlı kaydı yükle
      if (e.code === 'F9' && !e.repeat) {
        e.preventDefault();
        void quickLoad().then((ok) => push(t(ok ? 'pause.quickLoaded' : 'pause.noQuickSave'), ok ? 'good' : 'bad'));
        return;
      }
      const tgt = e.target as HTMLElement | null;
      if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.tagName === 'SELECT' || tgt.isContentEditable)) return;
      if (document.querySelector('[role="dialog"]') && e.code !== s.keys.deselect) return;
      // Ctrl+Z: son ordu emrini geri al
      if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey) && !e.repeat) {
        e.preventDefault();
        void useGame
          .getState()
          .command({ type: 'undoMove' })
          .then((r) => push(t(r.ok ? 'undo.done' : (r.error ?? 'undo.nothing')), r.ok ? 'good' : 'bad'));
        return;
      }
      // N: sıradaki orduya geç (klavye ile oynama)
      if (e.code === 'KeyN' && !document.querySelector('[role="dialog"]')) {
        const st = useGame.getState().state;
        const w = useGame.getState().world;
        if (st && w) {
          const mine = Object.values(st.armies).filter((a) => a.owner === st.player);
          if (mine.length) {
            const cur = useUI.getState().selectedArmies[0];
            const i = mine.findIndex((a) => a.id === cur);
            const next = mine[(i + (e.shiftKey ? mine.length - 1 : 1)) % mine.length];
            useUI.getState().selectArmies([next.id]);
            useUI.getState().focusOn(w.x[next.location], w.y[next.location]);
          }
        }
        e.preventDefault();
        return;
      }
      const action = (Object.keys(s.keys) as KeyAction[]).find((k) => s.keys[k] === e.code);
      if (!action) return;
      const g = useGame.getState();
      const u = useUI.getState();
      e.preventDefault();
      switch (action) {
        case 'endTurn':
          // Basılı tutmak turları art arda geçirmesin: her basış tek tur
          if (!e.repeat) g.step();
          break;
        case 'cycleMapMode': {
          const i = MAP_MODES.indexOf(u.mapMode);
          u.setMapMode(MAP_MODES[(i + 1) % MAP_MODES.length]);
          break;
        }
        case 'quickSave':
          g.save('quick', 'Hızlı kayıt').then(() => push(t('pause.quickSaved'), 'good'));
          break;
        case 'deselect':
          if (u.moveMode) u.setMoveMode(false);
          else if (u.right || u.selectedArmies.length) u.clearSelection();
          else if (u.leftTab) u.setLeftTab(null);
          else u.setPauseMenu(true);
          break;
        case 'centerCapital': {
          const st = g.state;
          const r = readCapital(st);
          if (r !== null && g.world) u.focusOn(g.world.x[r], g.world.y[r], 1);
          break;
        }
        default: {
          const tab = TAB_KEYS[action];
          if (tab) u.toggleLeftTab(tab);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [push, t]);

  if (!world || !geo || !state) return null;
  void cmd;

  return (
    <div className="flex h-full flex-col bg-bg">
      <TopBar />
      <div className="relative flex min-h-0 flex-1 flex-col-reverse md:flex-row">
        <LeftPanel />
        <div className="relative min-w-0 flex-1">
          <MapCanvas
            world={world}
            geo={geo}
            state={state}
            ctx={ctx}
            mode={ui.mapMode}
            viewer={state.player}
            selection={selection}
            showSeaNodes={ui.moveMode && ui.selectedArmies.some((id) => state.armies[id]?.isNavy)}
            previewPath={previewPath}
            previewArmy={previewArmy}
            onClick={onClick}
            onHover={onHover}
            focus={ui.focus}
          />
          <MapModeBar />
          <MapTools />
          <TurnSummary />
          <TerritoryReview />
          <AdminPanel />
          <Tutorial />
          <HoverTooltip />
          {ui.moveMode && (
            <div className="pointer-events-none absolute left-1/2 top-2 z-10 -translate-x-1/2 rounded border border-gold-2 bg-panel/90 px-3 py-1 text-xs text-gold-soft">{t('army.moveMode')}</div>
          )}
        </div>
        <RightPanel />
      </div>
      <NotificationLog />
      <PeaceDialog />
      <MinisterDialog />
      <ChatPanel />
      <PerfOverlay />
      <PauseMenu />
      <GameOverDialog />
    </div>
  );
}

/** En son hızlı kaydı yükle (F9) */
export async function quickLoad(): Promise<boolean> {
  const g = useGame.getState();
  if (!g.world) return false;
  const quick = (await listSaves()).filter((m) => m.kind === 'quick').sort((a, b) => b.savedAt - a.savedAt)[0];
  if (!quick) return false;
  const st = await readSave(quick.id, g.world.P);
  await g.loadState(st);
  return true;
}

function readCapital(st: ReturnType<typeof useGame.getState>['state']): number | null {
  if (!st) return null;
  const c = st.countries[st.player];
  return c && c.capital >= 0 ? c.capital : null;
}
