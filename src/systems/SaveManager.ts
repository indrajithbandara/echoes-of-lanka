import type { SaveData } from '../types/game';
import { WORLD_CONFIG } from '../engine/WorldMath';

const STORAGE_KEY = 'echoes_of_lanka_save_v1';
const LEGACY_STORAGE_KEY = 'gateway_to_the_past_save_v1';

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    language: 'si',
    character: 'male',
    quality: 'auto',
    muted: false,
    explored: false,
    collectedSymbols: [],
    inscriptionRead: false,
    puzzleSolved: false,
    gateUnlocked: false,
    missionComplete: false,
    checkpointId: 'start',
    playerPos: { ...WORLD_CONFIG.spawn },
    playerYaw: 0,
  };
}

export class SaveManager {
  public load(): SaveData | null {
    try {
      const raw =
        localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (!parsed || parsed.version !== 1) return null;
      const base = createDefaultSave();
      return {
        ...base,
        ...parsed,
        collectedSymbols: Array.isArray(parsed.collectedSymbols)
          ? parsed.collectedSymbols.filter((s) => s === 'sun' || s === 'lotus' || s === 'wheel')
          : [],
        playerPos:
          parsed.playerPos && typeof parsed.playerPos.x === 'number'
            ? parsed.playerPos
            : { ...WORLD_CONFIG.spawn },
      };
    } catch {
      return null;
    }
  }

  public hasProgress(save: SaveData | null): boolean {
    if (!save) return false;
    return (
      save.explored ||
      save.collectedSymbols.length > 0 ||
      save.inscriptionRead ||
      save.gateUnlocked ||
      save.missionComplete
    );
  }

  public save(data: SaveData): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota / privacy mode failures cleanly
    }
  }

  public clear(keepPrefs?: Pick<SaveData, 'language' | 'character' | 'quality' | 'muted'>): SaveData {
    const fresh = createDefaultSave();
    if (keepPrefs) {
      fresh.language = keepPrefs.language;
      fresh.character = keepPrefs.character;
      fresh.quality = keepPrefs.quality;
      fresh.muted = keepPrefs.muted;
    }
    this.save(fresh);
    return fresh;
  }
}
