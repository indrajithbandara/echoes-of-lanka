export type Language = 'si' | 'en';

export type CharacterId = 'male' | 'female';

export type QualityPreference = 'auto' | 'low' | 'medium' | 'high';
export type QualityLevel = 'low' | 'medium' | 'high';

export type SymbolId = 'sun' | 'lotus' | 'wheel';

export type MissionStage =
  | 'explore'
  | 'collect'
  | 'inscription'
  | 'puzzle'
  | 'unlock'
  | 'complete';

export type GameMode = 'title' | 'playing' | 'paused' | 'inscription' | 'puzzle' | 'victory';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SaveData {
  version: number;
  language: Language;
  character: CharacterId;
  quality: QualityPreference;
  muted: boolean;
  explored: boolean;
  collectedSymbols: SymbolId[];
  inscriptionRead: boolean;
  puzzleSolved: boolean;
  gateUnlocked: boolean;
  missionComplete: boolean;
  checkpointId: string;
  playerPos: Vec3;
  playerYaw: number;
}

export interface InteractableInfo {
  id: string;
  type: 'symbol' | 'inscription' | 'gate' | 'sanctuary';
  symbolId?: SymbolId;
  position: Vec3;
  radius: number;
  labelSi: string;
  labelEn: string;
}

export interface WaypointInfo {
  id: string;
  position: Vec3;
  label: string;
  kind: 'symbol' | 'inscription' | 'sanctuary';
  distance: number;
  screenAngle: number; // -1 (left) to 1 (right) relative to camera forward
  inFront: boolean;
}

export interface HUDState {
  mode: GameMode;
  language: Language;
  character: CharacterId;
  quality: QualityPreference;
  activeQuality: QualityLevel;
  fps: number;
  muted: boolean;
  stage: MissionStage;
  objectiveText: string;
  objectiveSubtext: string;
  collectedSymbols: SymbolId[];
  gateUnlocked: boolean;
  missionComplete: boolean;
  hasSave: boolean;
  activeInteractable: InteractableInfo | null;
  waypoints: WaypointInfo[];
  toast: { id: number; text: string; kind: 'info' | 'success' | 'checkpoint' } | null;
  isRunning: boolean;
  progressRatio: number;
}

export const SYMBOL_IDS: SymbolId[] = ['sun', 'lotus', 'wheel'];
