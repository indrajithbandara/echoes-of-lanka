import type { QualityLevel, QualityPreference } from '../types/game';

export interface QualitySettings {
  level: QualityLevel;
  pixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  fogFar: number;
  particleCount: number;
  grassDensity: number;
  antialias: boolean;
}

export class QualityManager {
  private preference: QualityPreference = 'auto';
  private activeLevel: QualityLevel = 'medium';
  private sampleFrames = 0;
  private sampleTime = 0;
  private currentFps = 60;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;
  private isMobile: boolean;

  constructor(isMobile: boolean) {
    this.isMobile = isMobile;
    this.activeLevel = isMobile ? 'medium' : 'high';
  }

  public getPreference(): QualityPreference {
    return this.preference;
  }

  public getActiveLevel(): QualityLevel {
    return this.activeLevel;
  }

  public getFps(): number {
    return this.currentFps;
  }

  public setPreference(pref: QualityPreference): QualitySettings {
    this.preference = pref;
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
    if (pref === 'auto') {
      this.activeLevel = this.isMobile ? 'medium' : 'high';
    } else {
      this.activeLevel = pref;
    }
    return this.getSettings();
  }

  public getSettings(): QualitySettings {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    switch (this.activeLevel) {
      case 'low':
        return {
          level: 'low',
          pixelRatio: Math.min(dpr, 1.0),
          shadowsEnabled: false,
          shadowMapSize: 512,
          fogFar: 95,
          particleCount: 80,
          grassDensity: 0.45,
          antialias: false,
        };
      case 'medium':
        return {
          level: 'medium',
          pixelRatio: Math.min(dpr, 1.25),
          shadowsEnabled: true,
          shadowMapSize: 1024,
          fogFar: 125,
          particleCount: 120,
          grassDensity: 0.68,
          antialias: true,
        };
      case 'high':
      default:
        return {
          level: 'high',
          pixelRatio: Math.min(dpr, 1.75),
          shadowsEnabled: true,
          shadowMapSize: 2048,
          fogFar: 165,
          particleCount: 240,
          grassDensity: 1.0,
          antialias: true,
        };
    }
  }

  /**
   * Feed frame delta time in seconds. Returns new QualitySettings if auto-tier changed.
   */
  public recordFrame(dt: number): QualitySettings | null {
    if (dt <= 0 || dt > 0.5) return null;
    this.sampleFrames += 1;
    this.sampleTime += dt;

    if (this.sampleTime < 1.2) return null;

    this.currentFps = Math.round(this.sampleFrames / this.sampleTime);
    this.sampleFrames = 0;
    this.sampleTime = 0;

    if (this.preference !== 'auto') return null;

    if (this.currentFps < 26) {
      this.lowFpsStreak += 1;
      this.highFpsStreak = 0;
      if (this.lowFpsStreak >= 2) {
        this.lowFpsStreak = 0;
        if (this.activeLevel === 'high') {
          this.activeLevel = 'medium';
          return this.getSettings();
        }
        if (this.activeLevel === 'medium') {
          this.activeLevel = 'low';
          return this.getSettings();
        }
      }
    } else if (this.currentFps > 54) {
      this.highFpsStreak += 1;
      this.lowFpsStreak = 0;
      if (this.highFpsStreak >= 4) {
        this.highFpsStreak = 0;
        if (this.activeLevel === 'low') {
          this.activeLevel = 'medium';
          return this.getSettings();
        }
      }
    } else {
      this.lowFpsStreak = 0;
      this.highFpsStreak = 0;
    }

    return null;
  }
}
