'use client';
/**
 * Arayüz ile simülasyon iş parçacığı arasındaki köprü.
 * Durum anlık görüntüleri iş parçacığından gelir; arayüz yalnızca komut göndererek durumu değiştirir.
 * Salt okunur sorgular (rota önizleme, muharebe tahmini, kabul olasılığı) en son anlık görüntü
 * üzerinde ana iş parçacığında hesaplanır.
 */
import { create } from 'zustand';
import type { CommandResult, GameState, GeoData, WorldData } from '@/game/types';
import { buildWorld, type World } from '@/game/world';
import { makeCtx, type Ctx } from '@/game/ctx';
import type { Command } from '@/game/commands';
import type { NewGameOptions } from '@/game/engine';
import type { FromWorker, ToWorker, Upcoming } from '@/worker/protocol';
import type { SaveKind } from '@/lib/saves';
import { viewFor } from '@/game/view';
import { useSettings } from './settings';
import { dateFromDay } from '@/game/calendar';
import { playDrums, playFanfare, playSound } from '@/lib/audio';
import { asset } from '@/lib/base';

type Status = 'idle' | 'loading' | 'ready' | 'error';

interface GameStore {
  status: Status;
  loadingText: string;
  world: World | null;
  worldData: WorldData | null;
  geo: GeoData | null;
  state: GameState | null;
  /** son turun savaş özeti (kazanılan/kaybedilen bölge, muharebe, kayıp) */
  turnSummary: { gained: number; lost: number; battlesWon: number; battlesLost: number; kills: number; casualties: number } | null;
  /** tur sonu toprak değişimleri (AoH2 gibi Boşluk ile tek tek gösterilir) */
  review: TerritoryChange[];
  reviewIdx: number;
  /** çevrimiçi oda sahibi: süzülmemiş tam durum (konuklara gönderilir) */
  rawState: GameState | null;
  upcoming: Upcoming[];
  playing: boolean;
  /** tur hesaplanıyor */
  busy: boolean;
  speed: number;
  turnMs: number;
  error: string | null;
  lastSaved: number | null;
  init: () => Promise<void>;
  newGame: (opts: NewGameOptions) => Promise<void>;
  loadState: (state: GameState) => Promise<void>;
  command: (cmd: Command) => Promise<CommandResult>;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  setSpeed: (speed: number) => void;
  step: () => void;
  save: (kind: SaveKind, name?: string) => Promise<void>;
  endGame: () => void;
  clearError: () => void;
}

/** Çevrimiçi mod bağlantıları (src/store/online.ts tarafından kurulur) */
export interface NetHooks {
  role: 'host' | 'guest';
  /** Konuk: komutu oda sahibine gönderir */
  command?: (cmd: Command) => Promise<CommandResult>;
  /** Tur için "hazırım" bildirimi */
  step: () => void;
  /** Oda sahibi: yeni durum anlık görüntüsü */
  onState?: (state: GameState) => void;
  /** Oyundan çıkılınca bağlantıları kapat */
  close?: () => void;
}
let net: NetHooks | null = null;
export function setNetHooks(h: NetHooks | null) {
  net = h;
}

/** Konuk: oda sahibinden gelen durumu doğrudan göster (kendi ülke etiketiyle) */
export async function receiveGuestState(state: GameState) {
  await useGame.getState().init();
  roCtx = null;
  const prev = useGame.getState().state;
  if (prev && prev.turn !== state.turn && prev.player === state.player) startReview(prev, state);
  useGame.setState({ state, busy: false, playing: false });
}

/** Oda sahibi: komutu insan oyuncu adına çalıştır */
export function commandAs(tag: string, cmd: Command): Promise<CommandResult> {
  return new Promise<CommandResult>((resolve) => {
    if (!worker) return resolve({ ok: false, error: 'err.noGame' });
    const id = nextCmdId++;
    pendingCommands.set(id, resolve);
    send({ type: 'command', id, cmd, as: tag });
  });
}

/** Oda sahibi: simülasyon iş parçacığında bir tur işlet */
export function stepNow() {
  if (useGame.getState().busy || !useGame.getState().state) return;
  useGame.setState({ busy: true });
  send({ type: 'step' });
}

export function setHumansInWorker(tags: string[]) {
  send({ type: 'humans', tags });
}

export interface TerritoryChange {
  province: number;
  gained: boolean;
  /** yeni denetleyen (kaybedilen) ya da önceki denetleyen (kazanılan) */
  other: string;
}

/** İki durum arasında oyuncunun kazandığı ve kaybettiği bölgeler (önce kayıplar: fark edilmesi önemli) */
export function territoryChanges(prev: GameState, next: GameState): TerritoryChange[] {
  const me = next.player;
  const lost: TerritoryChange[] = [];
  const gained: TerritoryChange[] = [];
  const n = Math.min(prev.provinces.length, next.provinces.length);
  for (let i = 0; i < n; i++) {
    const was = prev.provinces[i].controller === me;
    const is = next.provinces[i].controller === me;
    if (is && !was) gained.push({ province: i, gained: true, other: prev.provinces[i].controller });
    else if (was && !is) lost.push({ province: i, gained: false, other: next.provinces[i].controller });
  }
  return [...lost, ...gained];
}

function startReview(prev: GameState, next: GameState) {
  if (!useSettings.getState().territoryReview) return;
  const list = territoryChanges(prev, next);
  if (list.length) useGame.setState({ review: list, reviewIdx: 0 });
}

/** Gösterimde sonraki bölgeye geç (Boşluk); sonuncudan sonra kapanır */
export function nextReview(skipAll = false) {
  const { review, reviewIdx } = useGame.getState();
  if (!review.length) return;
  if (skipAll || reviewIdx + 1 >= review.length) useGame.setState({ review: [], reviewIdx: 0 });
  else useGame.setState({ reviewIdx: reviewIdx + 1 });
}

let worker: Worker | null = null;
let readyPromise: Promise<void> | null = null;
let pendingState: { resolve: () => void; reject: (e: Error) => void } | null = null;
const pendingCommands = new Map<number, (r: CommandResult) => void>();
let nextCmdId = 1;
let roCtx: { state: GameState; ctx: Ctx } | null = null;
let lastAutosaveKey = '';

const pendingSaves = new Map<number, { resolve: () => void; reject: (e: Error) => void }>();
let nextSaveId = 1;

/** Kaydı simülasyon iş parçacığı yazar (durumun sahibi odur; ana iş parçacığı takılmaz) */
function saveInWorker(kind: SaveKind, name?: string): Promise<void> {
  if (!worker) return Promise.reject(new Error('Simülasyon başlatılmadı'));
  const id = nextSaveId++;
  return new Promise((resolve, reject) => {
    pendingSaves.set(id, { resolve, reject });
    send({ type: 'save', id, kind, name });
  });
}

function send(msg: ToWorker) {
  worker?.postMessage(msg);
}

/** En son anlık görüntü üzerinde salt okunur bağlam */
export function readCtx(): Ctx | null {
  const { world, state } = useGame.getState();
  if (!world || !state) return null;
  if (!roCtx || roCtx.state !== state) roCtx = { state, ctx: makeCtx(world, state) };
  return roCtx.ctx;
}

function autosaveKey(state: GameState): string | null {
  const freq = useSettings.getState().autosave;
  if (freq === 'off') return null;
  const { y, m } = dateFromDay(state.day);
  if (freq === 'monthly') return `${y}-${m}`;
  if (freq === 'quarterly') return `${y}-q${Math.floor((m - 1) / 3)}`;
  return `${y}`;
}

export const useGame = create<GameStore>()((set, get) => ({
  status: 'idle',
  loadingText: '',
  world: null,
  worldData: null,
  geo: null,
  state: null,
  rawState: null,
  turnSummary: null,
  review: [],
  reviewIdx: 0,
  upcoming: [],
  playing: false,
  busy: false,
  speed: 2,
  turnMs: 0,
  error: null,
  lastSaved: null,

  init: async () => {
    if (readyPromise) return readyPromise;
    set({ status: 'loading', loadingText: 'loading.map' });
    readyPromise = (async () => {
      const [wRes, gRes] = await Promise.all([fetch(asset('/data/world.json')), fetch(asset('/data/world-geo.json'))]);
      if (!wRes.ok || !gRes.ok) throw new Error('Harita verisi yüklenemedi');
      const worldData = (await wRes.json()) as WorldData;
      const geo = (await gRes.json()) as GeoData;
      const world = buildWorld(worldData);
      set({ loadingText: 'loading.engine' });
      worker = new Worker(new URL('../worker/sim.worker.ts', import.meta.url), { type: 'module' });
      await new Promise<void>((resolve, reject) => {
        const w = worker!;
        w.onmessage = (e: MessageEvent<FromWorker>) => {
          if (e.data.type === 'ready') {
            w.onmessage = onWorkerMessage;
            resolve();
          } else if (e.data.type === 'error') reject(new Error(e.data.message));
        };
        w.onerror = (ev) => reject(new Error(ev.message || 'Simülasyon başlatılamadı'));
        send({ type: 'init', world: worldData });
      });
      worker.onerror = (ev) => set({ error: ev.message || 'Simülasyon hatası', playing: false });
      set({ world, worldData, geo, status: 'ready', loadingText: '', speed: useSettings.getState().defaultSpeed });
      send({ type: 'speed', speed: get().speed });
    })().catch((e: unknown) => {
      readyPromise = null;
      set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
      throw e;
    });
    return readyPromise;
  },

  newGame: async (opts) => {
    await get().init();
    lastAutosaveKey = '';
    await new Promise<void>((resolve, reject) => {
      pendingState = { resolve, reject };
      send({ type: 'new', options: opts });
    });
  },

  loadState: async (state) => {
    await get().init();
    lastAutosaveKey = autosaveKey(state) ?? '';
    await new Promise<void>((resolve, reject) => {
      pendingState = { resolve, reject };
      send({ type: 'load', state });
    });
  },

  command: (cmd) =>
    new Promise<CommandResult>((resolve) => {
      if (net?.role === 'guest' && net.command) {
        net.command(cmd).then(resolve);
        return;
      }
      if (!worker) {
        resolve({ ok: false, error: 'err.noGame' });
        return;
      }
      const id = nextCmdId++;
      pendingCommands.set(id, resolve);
      send({ type: 'command', id, cmd });
    }),

  play: () => {
    if (!net) send({ type: 'play' });
  },
  pause: () => send({ type: 'pause' }),
  togglePlay: () => (get().playing ? get().pause() : get().play()),
  setSpeed: (speed) => {
    const sp = Math.max(1, Math.min(5, speed));
    set({ speed: sp });
    send({ type: 'speed', speed: sp });
  },
  step: () => {
    // Toprak değişimi gösterimi sürerken tur bitirme düğmesi önce gösterimi kapatır
    if (get().review.length) {
      nextReview(true);
      return;
    }
    if (net) {
      net.step();
      return;
    }
    // Tur hesaplanırken yeni tur istenmez (tek basış = tek tur)
    if (get().playing || get().busy || !get().state) return;
    set({ busy: true });
    send({ type: 'step' });
  },
  save: async (kind, name) => {
    if (!get().state) return;
    await saveInWorker(kind, name);
    set({ lastSaved: Date.now() });
  },
  endGame: () => {
    net?.close?.();
    net = null;
    // Ana menüye dönerken son durum oturum kaydına yazılır ("devam et" için)
    writeSession();
    if (sessionTimer) clearTimeout(sessionTimer);
    sessionTimer = null;
    send({ type: 'unload' });
    roCtx = null;
    set({ state: null, playing: false, upcoming: [] });
  },
  clearError: () => set({ error: null }),
}));

function onWorkerMessage(e: MessageEvent<FromWorker>) {
  const msg = e.data;
  const store = useGame.getState();
  switch (msg.type) {
    case 'state': {
      const prev = store.state;
      const multi = net?.role === 'host' && (msg.state.humans?.length ?? 0) > 1;
      useGame.setState({ state: multi ? viewFor(msg.state, msg.state.player) : msg.state, rawState: multi ? msg.state : null, upcoming: msg.upcoming, playing: msg.playing, turnMs: msg.turnMs, ...(msg.reason === 'turn' || msg.reason === 'new' || msg.reason === 'load' ? { busy: false } : {}) });
      if (pendingState && (msg.reason === 'new' || msg.reason === 'load')) {
        pendingState.resolve();
        pendingState = null;
      }
      // Tur sonu savaş özeti ve toprak değişimi gösterimi
      if (prev && msg.reason === 'turn' && prev.player === msg.state.player) startReview(prev, msg.state);
      if (prev && msg.reason === 'turn' && prev.player === msg.state.player) {
        const me = msg.state.player;
        const a = prev.countries[me]?.stats;
        const b = msg.state.countries[me]?.stats;
        if (a && b) {
          let gained = 0;
          let lost = 0;
          const n = Math.min(prev.provinces.length, msg.state.provinces.length);
          for (let i = 0; i < n; i++) {
            const was = prev.provinces[i].controller === me;
            const is = msg.state.provinces[i].controller === me;
            if (is && !was) gained++;
            else if (was && !is) lost++;
          }
          const sum = { gained, lost, battlesWon: b.battlesWon - a.battlesWon, battlesLost: b.battlesLost - a.battlesLost, kills: Math.round(b.kills - a.kills), casualties: Math.round(b.casualties - a.casualties) };
          if (sum.gained || sum.lost || sum.battlesWon || sum.battlesLost || sum.casualties > 0) useGame.setState({ turnSummary: sum });
        }
      }
      // Yeni bildirimler için ses
      if (prev && (msg.reason === 'turn' || msg.reason === 'command')) {
        const lastId = prev.nextNotificationId;
        const fresh = msg.state.notifications.filter((n) => n.id >= lastId && n.player);
        if (fresh.some((n) => n.kind === 'war')) playDrums();
        else if (fresh.some((n) => n.kind === 'peace')) playFanfare();
        else if (msg.reason === 'command') void 0;
        else if (fresh.some((n) => n.severity === 'critical')) playSound('war');
        else if (fresh.some((n) => n.kind === 'battle')) playSound('battle');
        else if (fresh.length) playSound('notify');
      }
      if (net?.role === 'host') net.onState?.(msg.state);
      scheduleSessionSave();
      // Otomatik kayıt
      if (msg.reason === 'turn') {
        const key = autosaveKey(msg.state);
        if (key && key !== lastAutosaveKey) {
          if (lastAutosaveKey) {
            saveInWorker('auto')
              .then(() => useGame.setState({ lastSaved: Date.now() }))
              .catch((err: unknown) => useGame.setState({ error: `Otomatik kayıt başarısız: ${err instanceof Error ? err.message : String(err)}` }));
          }
          lastAutosaveKey = key;
        }
      }
      break;
    }
    case 'saved': {
      const p = pendingSaves.get(msg.id);
      pendingSaves.delete(msg.id);
      if (p) {
        if (msg.error) p.reject(new Error(msg.error));
        else p.resolve();
      }
      break;
    }
    case 'commandResult': {
      const r = pendingCommands.get(msg.id);
      pendingCommands.delete(msg.id);
      r?.(msg.result);
      break;
    }
    case 'error':
      if (pendingState) {
        pendingState.reject(new Error(msg.message));
        pendingState = null;
      }
      useGame.setState({ error: msg.message, playing: false, busy: false });
      break;
    default:
      break;
  }
}

/**
 * Oturum kaydı: sayfa yenilendiğinde ya da sekme kapandığında ilerleme kaybolmaz.
 * Duraklatılmışken her değişiklikten kısa süre sonra, oynarken en fazla 10 saniyede bir yazılır.
 * (Sayfa kapanırken başlatılan IndexedDB yazımı tamamlanmayabileceğinden yalnızca ona güvenilmez.)
 */
const SESSION_PLAYING_MS = 10_000;
const SESSION_IDLE_MS = 600;
let sessionTimer: ReturnType<typeof setTimeout> | null = null;
let sessionWrittenFor: GameState | null = null;
let lastSessionWrite = 0;

function writeSession(): void {
  const st = useGame.getState().state;
  if (!st || st === sessionWrittenFor) return;
  sessionWrittenFor = st;
  lastSessionWrite = Date.now();
  saveInWorker('session', 'Son oturum').catch(() => {});
}

function scheduleSessionSave(): void {
  const { playing } = useGame.getState();
  if (sessionTimer) {
    if (playing) return; // oynarken zamanlayıcı sürer
    clearTimeout(sessionTimer);
  }
  const delay = playing ? Math.max(SESSION_IDLE_MS, SESSION_PLAYING_MS - (Date.now() - lastSessionWrite)) : SESSION_IDLE_MS;
  sessionTimer = setTimeout(() => {
    sessionTimer = null;
    writeSession();
  }, delay);
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') writeSession();
  });
  window.addEventListener('pagehide', writeSession);
}

export { viewFor };

// Hata ayıklama ve uçtan uca testler için (tek oyunculu tarayıcı oyunu; gizli veri yok)
if (typeof window !== 'undefined') (window as unknown as { __aoc?: unknown }).__aoc = { useGame };
