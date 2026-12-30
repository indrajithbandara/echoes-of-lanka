import type {
  InteractableInfo,
  Language,
  MissionStage,
  SaveData,
  SymbolId,
  WaypointInfo,
} from '../types/game';
import { SYMBOL_IDS } from '../types/game';
import { translations } from '../i18n/translations';
import { WORLD_CONFIG } from '../engine/WorldMath';

export class MissionManager {
  public getStage(save: SaveData): MissionStage {
    if (save.missionComplete) return 'complete';
    if (save.gateUnlocked) return 'unlock';
    if (save.collectedSymbols.length === 3 && save.inscriptionRead) return 'puzzle';
    if (save.collectedSymbols.length === 3) return 'inscription';
    if (save.explored) return 'collect';
    return 'explore';
  }

  public getProgressRatio(save: SaveData): number {
    let score = 0;
    if (save.explored) score += 0.15;
    score += save.collectedSymbols.length * 0.18;
    if (save.inscriptionRead) score += 0.08;
    if (save.puzzleSolved) score += 0.15;
    if (save.missionComplete) score += 0.08;
    return Math.min(1, score);
  }

  public getObjectiveText(save: SaveData, lang: Language): { title: string; sub: string } {
    const t = translations[lang];
    const stage = this.getStage(save);
    switch (stage) {
      case 'explore':
        return { title: t.objectives.explore, sub: t.objectives.exploreSub };
      case 'collect':
        return {
          title: `${t.objectives.collect} (${save.collectedSymbols.length}/3)`,
          sub: t.objectives.collectSub,
        };
      case 'inscription':
        return { title: t.objectives.inscription, sub: t.objectives.inscriptionSub };
      case 'puzzle':
        return { title: t.objectives.puzzle, sub: t.objectives.puzzleSub };
      case 'unlock':
        return { title: t.objectives.unlock, sub: t.objectives.unlockSub };
      case 'complete':
      default:
        return { title: t.objectives.complete, sub: t.objectives.completeSub };
    }
  }

  public getNearestInteractable(
    px: number,
    pz: number,
    save: SaveData,
  ): InteractableInfo | null {
    const candidates: InteractableInfo[] = [];

    for (const id of SYMBOL_IDS) {
      if (save.collectedSymbols.includes(id)) continue;
      const p = WORLD_CONFIG.symbols[id];
      const nameSi = translations.si.symbolNames[id];
      const nameEn = translations.en.symbolNames[id];
      candidates.push({
        id: `symbol-${id}`,
        type: 'symbol',
        symbolId: id,
        position: { x: p.x, y: p.y, z: p.z },
        radius: 2.8,
        labelSi: translations.si.prompts.collectSymbol(nameSi),
        labelEn: translations.en.prompts.collectSymbol(nameEn),
      });
    }

    // Ancient stone inscription stele
    const ip = WORLD_CONFIG.inscriptionPos;
    candidates.push({
      id: 'inscription',
      type: 'inscription',
      position: { x: ip.x, y: 0.12, z: ip.z },
      radius: 3.1,
      labelSi:
        save.collectedSymbols.length === 3 && !save.gateUnlocked
          ? translations.si.prompts.solveSeal
          : translations.si.prompts.readInscription,
      labelEn:
        save.collectedSymbols.length === 3 && !save.gateUnlocked
          ? translations.en.prompts.solveSeal
          : translations.en.prompts.readInscription,
    });

    // Gate notice when still locked and player walks right up
    if (!save.gateUnlocked) {
      candidates.push({
        id: 'gate',
        type: 'gate',
        position: { x: 0, y: 0.12, z: WORLD_CONFIG.gateZ + 1.2 },
        radius: 2.4,
        labelSi: translations.si.prompts.gateLocked,
        labelEn: translations.en.prompts.gateLocked,
      });
    }

    let best: InteractableInfo | null = null;
    let bestDist = Infinity;
    for (const item of candidates) {
      const d = Math.hypot(px - item.position.x, pz - item.position.z);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }
    return best;
  }

  public getWaypoints(
    px: number,
    pz: number,
    cameraYaw: number,
    save: SaveData,
    lang: Language,
  ): WaypointInfo[] {
    const t = translations[lang];
    const targets: { id: string; x: number; z: number; label: string; kind: WaypointInfo['kind'] }[] = [];

    if (!save.gateUnlocked) {
      for (const id of SYMBOL_IDS as SymbolId[]) {
        if (!save.collectedSymbols.includes(id)) {
          targets.push({
            id,
            x: WORLD_CONFIG.symbols[id].x,
            z: WORLD_CONFIG.symbols[id].z,
            label: t.symbolNames[id],
            kind: 'symbol',
          });
        }
      }
      if (save.collectedSymbols.length === 3) {
        targets.push({
          id: 'inscription',
          x: WORLD_CONFIG.inscriptionPos.x,
          z: WORLD_CONFIG.inscriptionPos.z,
          label: t.inscriptionModal.title,
          kind: 'inscription',
        });
      }
    } else if (!save.missionComplete) {
      targets.push({
        id: 'sanctuary',
        x: WORLD_CONFIG.sanctuaryCenter.x,
        z: WORLD_CONFIG.sanctuaryCenter.z,
        label: t.victoryModal.areaName,
        kind: 'sanctuary',
      });
    }

    // Forward unit vector matching OrbitCamera convention
    const fwdX = -Math.sin(cameraYaw);
    const fwdZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);

    return targets.map((tgt) => {
      const dx = tgt.x - px;
      const dz = tgt.z - pz;
      const dist = Math.hypot(dx, dz);
      const nx = dx / Math.max(dist, 0.001);
      const nz = dz / Math.max(dist, 0.001);
      const dotFwd = nx * fwdX + nz * fwdZ;
      const dotRight = nx * rightX + nz * rightZ;
      const angle = Math.atan2(dotRight, dotFwd); // -PI..PI
      return {
        id: tgt.id,
        position: { x: tgt.x, y: 0, z: tgt.z },
        label: tgt.label,
        kind: tgt.kind,
        distance: Math.round(dist),
        screenAngle: Math.max(-1, Math.min(1, angle / (Math.PI * 0.55))),
        inFront: dotFwd > -0.25,
      };
    });
  }
}
