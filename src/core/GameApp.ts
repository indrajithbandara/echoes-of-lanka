import * as THREE from 'three';
import type {
  CharacterId,
  GameMode,
  HUDState,
  QualityPreference,
  SaveData,
} from '../types/game';
import { translations } from '../i18n/translations';
import { QualityManager, type QualitySettings } from '../engine/QualityManager';
import { TextureFactory, type TextureLibrary } from '../engine/TextureFactory';
import { WORLD_CONFIG, distanceToPokuna, getGroundHeight } from '../engine/WorldMath';
import { AnuradhapuraWorld } from '../world/AnuradhapuraWorld';
import { SkyAndAtmosphere } from '../world/SkyAndAtmosphere';
import { Collectibles } from '../world/Collectibles';
import { ExplorerCharacter, type AnimState } from '../characters/ExplorerCharacter';
import { InputController } from '../controls/InputController';
import { AudioManager } from '../audio/AudioManager';
import { SaveManager, createDefaultSave } from '../systems/SaveManager';
import { MissionManager } from '../systems/MissionManager';
import { UIManager } from '../ui/UIManager';

export class GameApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly uiRoot: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;

  private textures!: TextureLibrary;
  private world!: AnuradhapuraWorld;
  private sky!: SkyAndAtmosphere;
  private collectibles!: Collectibles;
  private player!: ExplorerCharacter;

  private readonly quality: QualityManager;
  private readonly input = new InputController();
  private readonly audio = new AudioManager();
  private readonly saveManager = new SaveManager();
  private readonly mission = new MissionManager();
  private readonly ui: UIManager;

  private save: SaveData;
  private mode: GameMode = 'title';
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;
  private contextLost = false;

  // Player kinematics
  private playerPos = new THREE.Vector3(WORLD_CONFIG.spawn.x, 0, WORLD_CONFIG.spawn.z);
  private playerVelY = 0;
  private playerYaw = 0; // 0 faces -Z (toward stupa)
  private isGrounded = true;
  private coyoteTimer = 0;
  private currentSpeedRatio = 0;
  private readonly playerRadius = 0.42;

  // Camera orbit state (spring-damped target -> current)
  private camYaw = 0;
  private camPitch = 0.34;
  private camTargetYaw = 0;
  private camTargetPitch = 0.34;
  private camCurrentPos = new THREE.Vector3(0, 4, 30);
  private camCurrentLook = new THREE.Vector3(0, 1.5, 22);
  private readonly tmpDesiredPos = new THREE.Vector3();
  private readonly tmpDesiredLook = new THREE.Vector3();
  private gateRevealTimer = 0;
  private headLookYaw = 0;
  private uiAccum = 0;
  private uiDirty = true;
  private lastAirborneVel = 0;

  // Toast state
  private toast: { id: number; text: string; kind: 'info' | 'success' | 'checkpoint' } | null = null;
  private toastCounter = 0;
  private toastTimeout: number | null = null;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;

    const isMobile =
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      window.innerWidth <= 768;
    this.quality = new QualityManager(isMobile);

    const existing = this.saveManager.load();
    this.save = existing ?? createDefaultSave();
    this.quality.setPreference(this.save.quality);
    this.audio.setMuted(this.save.muted);
    document.documentElement.lang = this.save.language;

    this.ui = new UIManager(this.uiRoot, {
      onStartNew: () => this.startNewGame(),
      onContinue: () => this.continueGame(),
      onRestart: () => this.restartGame(),
      onResume: () => this.setMode('playing'),
      onPauseToggle: () => {
        if (this.mode === 'playing') this.setMode('paused');
        else if (this.mode === 'paused') this.setMode('playing');
      },
      onLanguageToggle: () => this.toggleLanguage(),
      onSelectCharacter: (char) => this.selectCharacter(char),
      onSelectQuality: (pref) => this.selectQuality(pref),
      onToggleMute: () => this.toggleMute(),
      onJump: () => {
        this.audio.unlock();
        this.input.triggerJump();
      },
      onToggleRun: () => {
        this.audio.unlock();
        return this.input.toggleRun();
      },
      onInteract: () => {
        this.audio.unlock();
        this.input.triggerInteract();
      },
      onOpenPuzzleFromInscription: () => {
        this.audio.playStoneClick();
        this.setMode('puzzle');
      },
      onCloseModal: () => {
        this.audio.playStoneClick();
        this.setMode('playing');
      },
      onPuzzleSolved: () => this.handlePuzzleSolved(),
      onPuzzleWrong: () => {
        this.audio.playErrorTone();
        this.showToast(translations[this.save.language].toasts.wrongOrder, 'info');
      },
      onPuzzleClick: () => {
        this.audio.unlock();
        this.audio.playStoneClick();
      },
      onControlsMounted: (joy, knob, cam) => {
        this.input.attach(joy, knob, cam);
      },
    });
  }

  public init(): void {
    if (!this.isWebGLAvailable()) {
      this.ui.showWebGLError(this.save.language);
      return;
    }

    const q = this.quality.getSettings();
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: q.antialias,
        powerPreference: 'high-performance',
      });
    } catch {
      this.ui.showWebGLError(this.save.language);
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = q.shadowsEnabled;
    this.renderer.shadowMap.type =
      q.level === 'low' ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(q.pixelRatio);

    this.canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    // Scene & golden-hour atmospheric fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#c8d4dc');
    this.scene.fog = new THREE.Fog('#e6cfa4', 34, q.fogFar);

    this.camera = new THREE.PerspectiveCamera(56, 1, 0.15, 260);

    // Lighting — natural warm Sri Lankan golden-hour sun + soft sky/earth bounce
    const hemi = new THREE.HemisphereLight('#a9d0e8', '#7d5f3e', 0.92);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight('#ffe4b2', 2.05);
    this.sunLight.position.set(28, 34, -22);
    this.sunLight.castShadow = q.shadowsEnabled;
    this.sunLight.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 120;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const fill = new THREE.DirectionalLight('#bcd6ea', 0.42);
    fill.position.set(-18, 12, 26);
    this.scene.add(fill);

    // Build textures & 3D world
    this.textures = TextureFactory.createAll();
    this.sky = new SkyAndAtmosphere(this.textures.glowSprite, 240);
    this.sky.setVisibleDustCount(q.particleCount);
    this.scene.add(this.sky.group);

    this.world = new AnuradhapuraWorld(this.textures);
    this.world.setGrassDensity(q.grassDensity);
    this.scene.add(this.world.group);

    this.collectibles = new Collectibles(this.textures);
    this.scene.add(this.collectibles.group);

    this.player = new ExplorerCharacter(this.save.character, this.textures, (running) => {
      if (this.mode === 'playing' && this.isGrounded) {
        const onStone =
          Math.abs(this.playerPos.x) < 2.6 ||
          this.playerPos.z < -22 ||
          (Math.abs(this.playerPos.x - WORLD_CONFIG.monasteryCenter.x) < 5.6 &&
            Math.abs(this.playerPos.z - WORLD_CONFIG.monasteryCenter.z) < 6.4);
        this.audio.playFootstep(running, onStone);
      }
    });
    this.scene.add(this.player.root);

    this.applySaveToWorld(true);
    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pagehide', this.handlePagePersist);
    document.addEventListener('visibilitychange', this.handleVisibilityPersist);

    // Expose read-only profiling metrics for automated mobile QA
    Object.defineProperty(window, '__GTTP_METRICS__', {
      configurable: true,
      get: () => {
        const info = this.renderer.info;
        const fontsLoaded: string[] = [];
        document.fonts?.forEach((f) => {
          if (f.status === 'loaded') fontsLoaded.push(`${f.family}:${f.weight}`);
        });
        return {
          drawCalls: info.render.calls,
          triangles: info.render.triangles,
          geometries: info.memory.geometries,
          textures: info.memory.textures,
          fps: this.quality.getFps(),
          activeQuality: this.quality.getActiveLevel(),
          qualityPref: this.quality.getPreference(),
          pixelRatio: this.renderer.getPixelRatio(),
          mode: this.mode,
          stage: this.mission.getStage(this.save),
          playerPos: {
            x: Number(this.playerPos.x.toFixed(2)),
            y: Number(this.playerPos.y.toFixed(2)),
            z: Number(this.playerPos.z.toFixed(2)),
          },
          playerYaw: Number(this.playerYaw.toFixed(2)),
          camYaw: Number(this.camYaw.toFixed(2)),
          collectedSymbols: [...this.save.collectedSymbols],
          inscriptionRead: this.save.inscriptionRead,
          puzzleSolved: this.save.puzzleSolved,
          gateUnlocked: this.save.gateUnlocked,
          missionComplete: this.save.missionComplete,
          explored: this.save.explored,
          joystickActive: this.input.isJoystickActive(),
          contextLost: this.contextLost,
          fontsLoaded: [...new Set(fontsLoaded)],
        };
      },
    });

    // Unlock audio smoothly on first interaction anywhere
    const unlockOnce = () => {
      this.audio.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });

    this.ui.forceRefresh(this.buildHUDState());
    this.ui.hideLoading();

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private handlePagePersist = (): void => {
    if (this.mode === 'playing' || this.mode === 'paused') {
      this.save.playerPos = {
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
      };
      this.save.playerYaw = this.playerYaw;
      this.saveManager.save(this.save);
    }
  };

  private handleVisibilityPersist = (): void => {
    if (document.hidden) {
      this.handlePagePersist();
    }
  };

  private isWebGLAvailable(): boolean {
    try {
      const test = document.createElement('canvas');
      return !!(
        window.WebGLRenderingContext &&
        (test.getContext('webgl2') || test.getContext('webgl'))
      );
    } catch {
      return false;
    }
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.ui.setContextLost(true, this.save.language);
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.ui.setContextLost(false, this.save.language);
  };

  private handleResize = (): void => {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    this.camera.aspect = aspect;
    // Widen vertical FOV nicely on portrait 9:16 screens so players see landmarks & path clearly
    this.camera.fov = aspect < 0.75 ? 64 : aspect < 1.1 ? 58 : 50;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private applyQuality(q: QualitySettings): void {
    this.renderer.setPixelRatio(q.pixelRatio);
    this.renderer.shadowMap.enabled = q.shadowsEnabled;
    this.sunLight.castShadow = q.shadowsEnabled;
    if (this.sunLight.shadow.mapSize.x !== q.shadowMapSize) {
      this.sunLight.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.far = q.fogFar;
    }
    this.sky.setVisibleDustCount(q.particleCount);
    this.world.setGrassDensity(q.grassDensity);
  }

  private applySaveToWorld(instantGate: boolean): void {
    this.playerPos.set(
      this.save.playerPos.x,
      getGroundHeight(this.save.playerPos.x, this.save.playerPos.z),
      this.save.playerPos.z,
    );
    this.playerYaw = this.save.playerYaw || 0;
    this.camYaw = this.playerYaw;
    this.player.root.position.copy(this.playerPos);
    this.player.root.rotation.y = this.playerYaw;
    this.player.setCharacter(this.save.character, this.textures);

    for (const id of ['sun', 'lotus', 'wheel'] as const) {
      this.collectibles.setCollected(id, this.save.collectedSymbols.includes(id), false);
    }
    this.world.setGateUnlocked(this.save.gateUnlocked, instantGate);
  }

  private startNewGame(): void {
    this.audio.unlock();
    this.audio.playStoneClick();
    this.save = this.saveManager.clear({
      language: this.save.language,
      character: this.save.character,
      quality: this.save.quality,
      muted: this.save.muted,
    });
    this.applySaveToWorld(true);
    this.gateRevealTimer = 0;
    this.setMode('playing');
  }

  private continueGame(): void {
    this.audio.unlock();
    this.audio.playStoneClick();
    this.applySaveToWorld(true);
    this.setMode('playing');
  }

  private restartGame(): void {
    this.audio.unlock();
    this.audio.playStoneClick();
    this.save = this.saveManager.clear({
      language: this.save.language,
      character: this.save.character,
      quality: this.save.quality,
      muted: this.save.muted,
    });
    this.applySaveToWorld(true);
    this.gateRevealTimer = 0;
    this.showToast(translations[this.save.language].toasts.gameRestarted, 'info');
    this.setMode('playing');
  }

  private setMode(next: GameMode): void {
    this.mode = next;
    if (next !== 'playing') {
      this.input.reset();
    }
    this.ui.forceRefresh(this.buildHUDState());
  }

  private toggleLanguage(): void {
    this.audio.unlock();
    this.save.language = this.save.language === 'si' ? 'en' : 'si';
    document.documentElement.lang = this.save.language;
    this.saveManager.save(this.save);
    this.ui.forceRefresh(this.buildHUDState());
  }

  private selectCharacter(char: CharacterId): void {
    this.audio.unlock();
    this.audio.playStoneClick();
    this.save.character = char;
    this.player.setCharacter(char, this.textures);
    this.saveManager.save(this.save);
  }

  private selectQuality(pref: QualityPreference): void {
    this.audio.unlock();
    this.audio.playStoneClick();
    this.save.quality = pref;
    const settings = this.quality.setPreference(pref);
    this.applyQuality(settings);
    this.saveManager.save(this.save);
  }

  private toggleMute(): void {
    this.audio.unlock();
    this.save.muted = !this.save.muted;
    this.audio.setMuted(this.save.muted);
    this.saveManager.save(this.save);
    this.ui.forceRefresh(this.buildHUDState());
  }

  private handlePuzzleSolved(): void {
    this.save.puzzleSolved = true;
    this.save.gateUnlocked = true;
    this.save.checkpointId = 'gate_unlocked';
    this.save.playerPos = { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z };
    this.save.playerYaw = this.playerYaw;
    this.saveManager.save(this.save);

    this.world.setGateUnlocked(true, false);
    this.collectibles.spawnBurst(new THREE.Vector3(0, 2.2, WORLD_CONFIG.gateZ + 0.8), 28);
    this.audio.playGateUnlock();
    this.gateRevealTimer = 2.6;
    this.setMode('playing');
    this.showToast(translations[this.save.language].toasts.gateUnlocked, 'success');
  }

  private showToast(text: string, kind: 'info' | 'success' | 'checkpoint'): void {
    this.toastCounter++;
    this.toast = { id: this.toastCounter, text, kind };
    if (this.toastTimeout !== null) clearTimeout(this.toastTimeout);
    this.toastTimeout = window.setTimeout(() => {
      this.toast = null;
      this.ui.update(this.buildHUDState());
    }, 3400);
    this.ui.update(this.buildHUDState());
  }

  private persistCheckpoint(checkpointId: string): void {
    this.save.checkpointId = checkpointId;
    this.save.playerPos = {
      x: this.playerPos.x,
      y: this.playerPos.y,
      z: this.playerPos.z,
    };
    this.save.playerYaw = this.playerYaw;
    this.saveManager.save(this.save);
  }

  private handleInteractAction(): void {
    const target = this.mission.getNearestInteractable(
      this.playerPos.x,
      this.playerPos.z,
      this.save,
    );
    if (!target) return;

    const t = translations[this.save.language];

    if (target.type === 'symbol' && target.symbolId) {
      const id = target.symbolId;
      if (this.save.collectedSymbols.includes(id)) return;
      this.player.triggerInteract();
      this.save.collectedSymbols.push(id);
      this.save.explored = true;
      this.collectibles.setCollected(id, true, true);
      this.audio.playCollectChime();
      this.persistCheckpoint(`symbol_${id}`);
      this.uiDirty = true;

      const count = this.save.collectedSymbols.length;
      if (count === 3) {
        this.showToast(t.toasts.allSymbols, 'success');
      } else {
        this.showToast(t.toasts.collected(t.symbolNames[id], count), 'success');
      }
      return;
    }

    if (target.type === 'inscription') {
      this.player.triggerInteract();
      this.audio.playStoneClick();
      this.save.explored = true;
      this.save.inscriptionRead = true;
      this.persistCheckpoint('inscription');
      if (this.save.collectedSymbols.length === 3 && !this.save.gateUnlocked) {
        this.setMode('puzzle');
      } else {
        this.setMode('inscription');
      }
      return;
    }

    if (target.type === 'gate') {
      this.audio.playStoneClick();
      this.showToast(t.prompts.gateLocked, 'info');
    }
  }

  private buildHUDState(): HUDState {
    const obj = this.mission.getObjectiveText(this.save, this.save.language);
    return {
      mode: this.mode,
      language: this.save.language,
      character: this.save.character,
      quality: this.save.quality,
      activeQuality: this.quality.getActiveLevel(),
      fps: this.quality.getFps(),
      muted: this.save.muted,
      stage: this.mission.getStage(this.save),
      objectiveText: obj.title,
      objectiveSubtext: obj.sub,
      collectedSymbols: [...this.save.collectedSymbols],
      gateUnlocked: this.save.gateUnlocked,
      missionComplete: this.save.missionComplete,
      hasSave: this.saveManager.hasProgress(this.save),
      activeInteractable:
        this.mode === 'playing'
          ? this.mission.getNearestInteractable(this.playerPos.x, this.playerPos.z, this.save)
          : null,
      waypoints: this.mission.getWaypoints(
        this.playerPos.x,
        this.playerPos.z,
        this.camYaw,
        this.save,
        this.save.language,
      ),
      toast: this.toast,
      isRunning: this.input.isRunning(),
      progressRatio: this.mission.getProgressRatio(this.save),
    };
  }

  private updatePlayer(dt: number): AnimState {
    const inp = this.input.sample();

    // Spring-damped camera drag targets
    const sens = 0.0055;
    this.camTargetYaw -= inp.cameraDeltaX * sens;
    this.camTargetPitch = Math.max(
      0.16,
      Math.min(0.84, this.camTargetPitch + inp.cameraDeltaY * sens * 0.72),
    );
    const camBlend = 1 - Math.exp(-12 * dt);
    this.camYaw += (this.camTargetYaw - this.camYaw) * camBlend;
    this.camPitch += (this.camTargetPitch - this.camPitch) * camBlend;

    if (inp.interactPressed) {
      this.handleInteractAction();
    }

    // Movement vector relative to camera yaw
    const inputMag = Math.hypot(inp.moveX, inp.moveY);
    const moveSpeed = inp.running ? 7.2 : 4.2;

    if (inputMag > 0.05) {
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const dirX = fwdX * -inp.moveY + rightX * inp.moveX;
      const dirZ = fwdZ * -inp.moveY + rightZ * inp.moveX;
      const dLen = Math.hypot(dirX, dirZ) || 1;
      const nx = dirX / dLen;
      const nz = dirZ / dLen;

      const step = moveSpeed * inputMag * dt;
      const resolved = this.world.colliders.resolve(
        this.playerPos.x + nx * step,
        this.playerPos.z + nz * step,
        this.playerRadius,
      );
      this.playerPos.x = resolved.x;
      this.playerPos.z = resolved.z;

      // Smooth turn toward heading
      const targetYaw = Math.atan2(nx, nz);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-13 * dt));
    }

    // Ground height & Jump physics with landing squash trigger
    const groundY = getGroundHeight(this.playerPos.x, this.playerPos.z);
    if (this.isGrounded) {
      this.coyoteTimer = 0.12;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      this.lastAirborneVel = this.playerVelY;
    }

    if (inp.jumpPressed && this.coyoteTimer > 0) {
      this.playerVelY = 6.6;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.lastAirborneVel = 6.6;
    }

    this.playerVelY -= 17.5 * dt;
    this.playerPos.y += this.playerVelY * dt;

    if (this.playerPos.y <= groundY) {
      if (!this.isGrounded && this.lastAirborneVel < -2.0) {
        this.player.triggerLand(this.lastAirborneVel);
      }
      this.playerPos.y = groundY;
      this.playerVelY = 0;
      this.isGrounded = true;
    }

    this.player.root.position.copy(this.playerPos);
    this.player.root.rotation.y = this.playerYaw;

    // Gentle head look-at when standing near a relic or inscription stele
    const nearest = this.mission.getNearestInteractable(
      this.playerPos.x,
      this.playerPos.z,
      this.save,
    );
    if (nearest && nearest.type !== 'gate') {
      const toYaw = Math.atan2(
        nearest.position.x - this.playerPos.x,
        nearest.position.z - this.playerPos.z,
      );
      let diff = toYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.headLookYaw = diff;
    } else {
      this.headLookYaw = 0;
    }

    // Keep shadow map centered around explorer for crisp mobile shadows
    this.sunLight.position.set(this.playerPos.x + 26, 34, this.playerPos.z - 22);
    this.sunLight.target.position.set(this.playerPos.x, 0, this.playerPos.z - 6);

    // Distance-reactive pokuna water ambience
    this.audio.updateProximityWater(distanceToPokuna(this.playerPos.x, this.playerPos.z));

    // Mission triggers
    if (!this.save.explored && this.playerPos.z < 15.5) {
      this.save.explored = true;
      this.persistCheckpoint('explored');
      this.uiDirty = true;
      this.showToast(translations[this.save.language].toasts.explored, 'checkpoint');
    }

    if (this.save.gateUnlocked && !this.save.missionComplete && this.playerPos.z < -25.8) {
      this.save.missionComplete = true;
      this.persistCheckpoint('sanctuary_complete');
      this.audio.playCollectChime();
      this.setMode('victory');
    }

    this.currentSpeedRatio = inputMag;
    if (!this.isGrounded) return 'jump';
    if (inputMag > 0.08) return inp.running ? 'run' : 'walk';
    return 'idle';
  }

  private clampCameraObstacle(camPos: THREE.Vector3): void {
    // Keep camera smoothly inside world perimeter
    camPos.x = Math.max(
      WORLD_CONFIG.bounds.minX + 1.2,
      Math.min(WORLD_CONFIG.bounds.maxX - 1.2, camPos.x),
    );
    camPos.z = Math.max(
      WORLD_CONFIG.bounds.minZ + 1.2,
      Math.min(WORLD_CONFIG.bounds.maxZ - 1.2, camPos.z),
    );

    // Prevent camera from slicing behind the northern enclosure wall outside the open gate
    const wallZ = WORLD_CONFIG.gateZ;
    const inGateGap = Math.abs(camPos.x) < WORLD_CONFIG.gateHalfWidth - 0.3 && this.save.gateUnlocked;
    if (!inGateGap) {
      if (this.playerPos.z > wallZ && camPos.z < wallZ + 1.15) {
        camPos.z = wallZ + 1.15;
      } else if (this.playerPos.z < wallZ && camPos.z > wallZ - 1.15) {
        camPos.z = wallZ - 1.15;
      }
    }

    // Keep camera clear of stupa masonry base
    const sx = camPos.x - WORLD_CONFIG.stupaCenter.x;
    const sz = camPos.z - WORLD_CONFIG.stupaCenter.z;
    const stupaSafe = 14.3;
    if (Math.abs(sx) < stupaSafe && Math.abs(sz) < stupaSafe) {
      const dx = stupaSafe - Math.abs(sx);
      const dz = stupaSafe - Math.abs(sz);
      if (dx < dz) camPos.x = Math.sign(sx || 1) * stupaSafe;
      else camPos.z = WORLD_CONFIG.stupaCenter.z + Math.sign(sz || 1) * stupaSafe;
    }

    // Never dip below terrain height
    const camGround = getGroundHeight(camPos.x, camPos.z) + 0.65;
    if (camPos.y < camGround) camPos.y = camGround;
  }

  private updateCamera(dt: number): void {
    const smooth = 1 - Math.exp(-9.0 * dt);

    if (this.mode === 'title') {
      const orbit = Math.sin(this.elapsed * 0.14) * 0.28;
      this.tmpDesiredPos.set(Math.sin(orbit) * 6.5, 5.8, 17.5 + Math.cos(orbit) * 1.4);
      this.tmpDesiredLook.set(0, 3.4, -22);
      this.camCurrentPos.lerp(this.tmpDesiredPos, this.elapsed < 0.25 ? 1 : 1 - Math.exp(-3.2 * dt));
      this.camCurrentLook.lerp(this.tmpDesiredLook, this.elapsed < 0.25 ? 1 : 1 - Math.exp(-3.2 * dt));
      this.camera.position.copy(this.camCurrentPos);
      this.camera.lookAt(this.camCurrentLook);
      return;
    }

    if (this.gateRevealTimer > 0) {
      this.gateRevealTimer = Math.max(0, this.gateRevealTimer - dt);
      this.tmpDesiredPos.set(0, 3.8, -11.8);
      this.tmpDesiredLook.set(0, 3.4, -36);
      this.camCurrentPos.lerp(this.tmpDesiredPos, 1 - Math.exp(-4.0 * dt));
      this.camCurrentLook.lerp(this.tmpDesiredLook, 1 - Math.exp(-4.0 * dt));
      this.camera.position.copy(this.camCurrentPos);
      this.camera.lookAt(this.camCurrentLook);
      return;
    }

    const aspect = this.camera.aspect;
    const dist = aspect < 0.78 ? 6.5 : 5.8;
    const heightOffset = Math.sin(this.camPitch) * dist;
    const horizDist = Math.cos(this.camPitch) * dist;

    this.tmpDesiredPos.set(
      this.playerPos.x + Math.sin(this.camYaw) * horizDist,
      this.playerPos.y + 1.45 + heightOffset,
      this.playerPos.z + Math.cos(this.camYaw) * horizDist,
    );
    this.clampCameraObstacle(this.tmpDesiredPos);

    this.tmpDesiredLook.set(
      this.playerPos.x - Math.sin(this.camYaw) * 1.8,
      this.playerPos.y + 1.55,
      this.playerPos.z - Math.cos(this.camYaw) * 1.8,
    );

    this.camCurrentPos.lerp(this.tmpDesiredPos, smooth);
    this.camCurrentLook.lerp(this.tmpDesiredLook, smooth);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    // Adaptive FPS quality tuning
    const changed = this.quality.recordFrame(rawDt);
    if (changed) {
      this.applyQuality(changed);
    }

    if (this.contextLost) return;

    this.sky.update(this.elapsed);
    this.world.update(this.elapsed, dt);
    this.collectibles.update(
      this.elapsed,
      dt,
      this.save.collectedSymbols.length === 3,
      this.save.gateUnlocked,
    );

    let animState: AnimState = 'idle';
    if (this.mode === 'playing') {
      animState = this.updatePlayer(dt);
    }
    this.player.update(
      dt,
      animState,
      this.currentSpeedRatio,
      this.playerVelY,
      this.headLookYaw,
    );
    this.updateCamera(dt);

    // Throttle DOM HUD updates (~10Hz) unless state explicitly changed
    this.uiAccum += dt;
    if (this.mode === 'playing' && (this.uiDirty || this.uiAccum >= 0.1)) {
      this.uiAccum = 0;
      this.uiDirty = false;
      this.ui.update(this.buildHUDState());
    } else if (this.mode === 'paused' && this.uiAccum >= 0.4) {
      this.uiAccum = 0;
      this.ui.update(this.buildHUDState());
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pagehide', this.handlePagePersist);
    document.removeEventListener('visibilitychange', this.handleVisibilityPersist);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    if (this.toastTimeout !== null) clearTimeout(this.toastTimeout);
    this.input.detach();
    this.audio.dispose();
    this.sky.dispose();
    this.textures.dispose();
    this.renderer?.dispose();
  }
}
