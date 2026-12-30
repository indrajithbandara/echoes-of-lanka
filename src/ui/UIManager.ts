import type {
  CharacterId,
  HUDState,
  Language,
  QualityPreference,
  SymbolId,
} from '../types/game';
import { SYMBOL_IDS } from '../types/game';
import { translations } from '../i18n/translations';
import { getSymbolSvg, UI_ICONS } from './Icons';

export interface UICallbacks {
  onStartNew: () => void;
  onContinue: () => void;
  onRestart: () => void;
  onResume: () => void;
  onPauseToggle: () => void;
  onLanguageToggle: () => void;
  onSelectCharacter: (char: CharacterId) => void;
  onSelectQuality: (pref: QualityPreference) => void;
  onToggleMute: () => void;
  onJump: () => void;
  onToggleRun: () => boolean;
  onInteract: () => void;
  onOpenPuzzleFromInscription: () => void;
  onCloseModal: () => void;
  onPuzzleSolved: () => void;
  onPuzzleWrong: () => void;
  onPuzzleClick: () => void;
  onControlsMounted: (
    joyZone: HTMLElement,
    joyKnob: HTMLElement,
    camZone: HTMLElement,
  ) => void;
}

export class UIManager {
  private readonly root: HTMLElement;
  private readonly cb: UICallbacks;
  private loadingEl: HTMLElement;
  private contextLostEl: HTMLElement | null = null;
  private renderedMode: string = '';
  private renderedLang: Language = 'si';
  private puzzleSlots: Record<'top' | 'left' | 'right', SymbolId> = {
    top: 'lotus',
    left: 'sun',
    right: 'wheel',
  };

  // Cached HUD refs for zero-jank per-frame updates
  private objTitleEl: HTMLElement | null = null;
  private objSubEl: HTMLElement | null = null;
  private progressFillEl: HTMLElement | null = null;
  private compassEl: HTMLElement | null = null;
  private promptEl: HTMLButtonElement | null = null;
  private interactBtnEl: HTMLButtonElement | null = null;
  private runBtnEl: HTMLButtonElement | null = null;
  private muteBtnEl: HTMLButtonElement | null = null;
  private symbolPipEls: Partial<Record<SymbolId, HTMLElement>> = {};
  private toastEl: HTMLElement | null = null;
  private lastToastId = -1;
  private fpsEl: HTMLElement | null = null;
  private lastObjTitle = '';
  private lastObjSub = '';
  private lastProgressPct = -1;
  private lastMuted: boolean | null = null;
  private lastFoundKey = '';
  private lastRunActive: boolean | null = null;
  private lastCompassHtml = '';
  private lastPromptText = '';
  private lastInteractAvail: boolean | null = null;

  constructor(root: HTMLElement, callbacks: UICallbacks) {
    this.root = root;
    this.cb = callbacks;
    this.loadingEl = document.createElement('div');
    this.loadingEl.className = 'loading-overlay';
    this.loadingEl.innerHTML = `
      <div class="loading-emblem">${getSymbolSvg('lotus', 38)}</div>
      <div class="loading-text">${translations.si.loading}</div>
    `;
    this.root.appendChild(this.loadingEl);
  }

  public hideLoading(): void {
    this.loadingEl.classList.add('hidden');
    window.setTimeout(() => {
      this.loadingEl.remove();
    }, 600);
  }

  public showWebGLError(lang: Language): void {
    const t = translations[lang];
    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2>${t.webglError.title}</h2>
            <p class="modal-sub">${t.webglError.body}</p>
          </div>
          <button class="btn-primary" id="btn-webgl-retry">${t.webglError.retry}</button>
        </div>
      </div>
    `;
    document.getElementById('btn-webgl-retry')?.addEventListener('click', () => {
      window.location.reload();
    });
  }

  public setContextLost(lost: boolean, lang: Language): void {
    const t = translations[lang];
    if (lost) {
      if (!this.contextLostEl) {
        this.contextLostEl = document.createElement('div');
        this.contextLostEl.className = 'context-banner';
        this.contextLostEl.innerHTML = `
          <div style="display:flex;flex-direction:column;align-items:center;gap:14px;max-width:320px;">
            <div>${t.contextLost}</div>
            <button class="btn-secondary" id="btn-ctx-reload" style="width:auto;min-width:140px;">${t.webglError.retry}</button>
          </div>
        `;
        this.contextLostEl
          .querySelector('#btn-ctx-reload')
          ?.addEventListener('click', () => window.location.reload());
        this.root.appendChild(this.contextLostEl);
      }
    } else if (this.contextLostEl) {
      this.contextLostEl.remove();
      this.contextLostEl = null;
    }
  }

  public update(state: HUDState): void {
    const modeChanged =
      state.mode !== this.renderedMode || state.language !== this.renderedLang;

    if (modeChanged) {
      this.renderedMode = state.mode;
      this.renderedLang = state.language;
      this.renderScreen(state);
    }

    if (state.mode === 'playing') {
      this.updateHUDLive(state);
    } else if (state.mode === 'paused' && this.fpsEl) {
      const t = translations[state.language];
      this.fpsEl.textContent = `${state.activeQuality.toUpperCase()} • ${state.fps} ${t.fpsLabel}`;
    }

    this.updateToast(state);
  }

  public forceRefresh(state: HUDState): void {
    this.renderedMode = '';
    this.update(state);
  }

  private renderScreen(state: HUDState): void {
    const t = translations[state.language];
    // Preserve loading/context banners if active
    const keepLoading = this.loadingEl.isConnected && !this.loadingEl.classList.contains('hidden');
    this.root.innerHTML = '';
    if (keepLoading) this.root.appendChild(this.loadingEl);
    if (this.contextLostEl) this.root.appendChild(this.contextLostEl);
    this.toastEl = null;
    this.lastToastId = -1;
    this.fpsEl = null;

    if (state.mode === 'title') {
      this.renderTitle(state, t);
    } else {
      // Keep gameplay HUD visible behind modals for immersion
      this.renderHUD(state, t);
      if (state.mode === 'paused') this.renderPauseModal(state, t);
      if (state.mode === 'inscription') this.renderInscriptionModal(state, t);
      if (state.mode === 'puzzle') this.renderPuzzleModal(state, t);
      if (state.mode === 'victory') this.renderVictoryModal(state, t);
    }
  }

  private renderTitle(state: HUDState, t: (typeof translations)['si']): void {
    const el = document.createElement('div');
    el.className = 'title-screen';
    el.innerHTML = `
      <div class="title-top-bar">
        <span class="mission-kicker">${t.missionTag} • ${t.missionTitle}</span>
        <div style="display:flex;gap:7px;">
          <button class="icon-chip" id="btn-title-mute" aria-label="Audio toggle">
            ${state.muted ? UI_ICONS.soundOff : UI_ICONS.soundOn}
          </button>
          <button class="icon-chip" id="btn-title-lang" aria-label="Switch language">
            ${t.langSwitch}
          </button>
        </div>
      </div>

      <div class="title-hero">
        <h1>${t.title}</h1>
        <p class="title-subtitle">${t.subtitle}</p>
      </div>

      <div class="title-bottom-card">
        <div class="section-label">${t.selectCharacter}</div>
        <div class="character-grid">
          <button class="char-card ${state.character === 'male' ? 'selected' : ''}" id="btn-char-male">
            <div class="char-name">${t.maleName}</div>
            <div class="char-role">${t.maleRole}</div>
          </button>
          <button class="char-card ${state.character === 'female' ? 'selected' : ''}" id="btn-char-female">
            <div class="char-name">${t.femaleName}</div>
            <div class="char-role">${t.femaleRole}</div>
          </button>
        </div>

        <div class="btn-row">
          ${
            state.hasSave
              ? `<button class="btn-primary" id="btn-continue">${t.continueGame}</button>
                 <button class="btn-secondary" id="btn-start-new">${t.restartGame}</button>`
              : `<button class="btn-primary" id="btn-start-new">${t.playNew}</button>`
          }
        </div>

        <div class="title-note">${t.historicalNote}</div>
      </div>
    `;
    this.root.appendChild(el);

    el.querySelector('#btn-title-lang')?.addEventListener('click', () => this.cb.onLanguageToggle());
    el.querySelector('#btn-title-mute')?.addEventListener('click', () => {
      this.cb.onToggleMute();
      const btn = el.querySelector('#btn-title-mute');
      if (btn) btn.innerHTML = !state.muted ? UI_ICONS.soundOff : UI_ICONS.soundOn;
    });
    el.querySelector('#btn-char-male')?.addEventListener('click', () => {
      this.cb.onSelectCharacter('male');
      el.querySelector('#btn-char-male')?.classList.add('selected');
      el.querySelector('#btn-char-female')?.classList.remove('selected');
    });
    el.querySelector('#btn-char-female')?.addEventListener('click', () => {
      this.cb.onSelectCharacter('female');
      el.querySelector('#btn-char-female')?.classList.add('selected');
      el.querySelector('#btn-char-male')?.classList.remove('selected');
    });
    el.querySelector('#btn-continue')?.addEventListener('click', () => this.cb.onContinue());
    el.querySelector('#btn-start-new')?.addEventListener('click', () => this.cb.onStartNew());
  }

  private renderHUD(state: HUDState, t: (typeof translations)['si']): void {
    const hud = document.createElement('div');
    hud.className = 'hud-layer';
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    hud.innerHTML = `
      <div class="hud-top">
        <div class="objective-card">
          <div class="objective-title" id="hud-obj-title"></div>
          <div class="objective-sub" id="hud-obj-sub"></div>
          <div class="symbol-strip">
            ${SYMBOL_IDS.map(
              (id) =>
                `<div class="symbol-pip" id="pip-${id}" title="${t.symbolNames[id]}">${getSymbolSvg(id, 15)}</div>`,
            ).join('')}
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="hud-progress-fill" style="width:${Math.round(state.progressRatio * 100)}%"></div>
          </div>
          <div class="compass-mobile" id="hud-compass"></div>
        </div>

        <div class="hud-actions">
          <button class="icon-chip" id="btn-hud-mute" aria-label="Toggle Audio">
            ${state.muted ? UI_ICONS.soundOff : UI_ICONS.soundOn}
          </button>
          <button class="icon-chip" id="btn-hud-pause" aria-label="Pause Menu">
            ${UI_ICONS.pause}
          </button>
        </div>
      </div>

      ${
        state.mode === 'playing'
          ? `
        <div class="camera-drag-zone" id="camera-drag-zone" aria-hidden="true"></div>
        <button class="interact-prompt" id="hud-interact-prompt" style="display:none;"></button>

        <div class="joystick-zone" id="joystick-zone" aria-label="Movement joystick">
          <div class="joystick-ring"></div>
          <div class="joystick-knob" id="joystick-knob"></div>
        </div>

        <div class="action-cluster">
          <button class="action-btn run-btn ${state.isRunning ? 'active' : ''}" id="btn-run" aria-label="${t.run}">
            ${UI_ICONS.run}
            <span>${t.run}</span>
          </button>
          <button class="action-btn interact-btn" id="btn-interact" aria-label="${t.interact}">
            ${UI_ICONS.interact}
            <span>${t.interact}</span>
          </button>
          <button class="action-btn jump-btn" id="btn-jump" aria-label="${t.jump}">
            ${UI_ICONS.jump}
            <span>${t.jump}</span>
          </button>
        </div>

        <div class="controls-hint">${isTouch || window.innerWidth <= 768 ? t.controlsHintMobile : t.controlsHintDesktop}</div>
      `
          : ''
      }
    `;

    this.root.appendChild(hud);

    this.objTitleEl = hud.querySelector('#hud-obj-title');
    this.objSubEl = hud.querySelector('#hud-obj-sub');
    this.progressFillEl = hud.querySelector('#hud-progress-fill');
    this.compassEl = hud.querySelector('#hud-compass');
    this.promptEl = hud.querySelector('#hud-interact-prompt');
    this.interactBtnEl = hud.querySelector('#btn-interact');
    this.runBtnEl = hud.querySelector('#btn-run');
    this.muteBtnEl = hud.querySelector('#btn-hud-mute');
    this.symbolPipEls = {
      sun: hud.querySelector<HTMLElement>('#pip-sun') ?? undefined,
      lotus: hud.querySelector<HTMLElement>('#pip-lotus') ?? undefined,
      wheel: hud.querySelector<HTMLElement>('#pip-wheel') ?? undefined,
    };

    this.lastObjTitle = '';
    this.lastObjSub = '';
    this.lastProgressPct = -1;
    this.lastMuted = null;
    this.lastFoundKey = '';
    this.lastRunActive = null;
    this.lastCompassHtml = '';
    this.lastPromptText = '\u0000';
    this.lastInteractAvail = null;

    this.muteBtnEl?.addEventListener('click', () => this.cb.onToggleMute());
    hud.querySelector('#btn-hud-pause')?.addEventListener('click', () => this.cb.onPauseToggle());

    if (state.mode === 'playing') {
      const joyZone = hud.querySelector('#joystick-zone') as HTMLElement;
      const joyKnob = hud.querySelector('#joystick-knob') as HTMLElement;
      const camZone = hud.querySelector('#camera-drag-zone') as HTMLElement;
      this.cb.onControlsMounted(joyZone, joyKnob, camZone);

      const bindAction = (el: Element | null, action: () => void) => {
        if (!el) return;
        let lastFire = 0;
        const fire = () => {
          const now = performance.now();
          if (now - lastFire < 120) return;
          lastFire = now;
          action();
        };
        const clearPressed = () => el.classList.remove('pressed');
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          el.classList.add('pressed');
          fire();
        });
        el.addEventListener('pointerup', clearPressed);
        el.addEventListener('pointercancel', clearPressed);
        el.addEventListener('lostpointercapture', clearPressed);
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          fire();
        });
      };

      bindAction(hud.querySelector('#btn-jump'), () => this.cb.onJump());
      bindAction(this.runBtnEl, () => {
        const active = this.cb.onToggleRun();
        this.runBtnEl?.classList.toggle('active', active);
        this.lastRunActive = active;
      });
      bindAction(this.interactBtnEl, () => this.cb.onInteract());
      bindAction(this.promptEl, () => this.cb.onInteract());
    }

    this.updateHUDLive(state);
  }

  private updateHUDLive(state: HUDState): void {
    const t = translations[state.language];
    if (this.objTitleEl && state.objectiveText !== this.lastObjTitle) {
      this.lastObjTitle = state.objectiveText;
      this.objTitleEl.textContent = state.objectiveText;
    }
    if (this.objSubEl && state.objectiveSubtext !== this.lastObjSub) {
      this.lastObjSub = state.objectiveSubtext;
      this.objSubEl.textContent = state.objectiveSubtext;
    }
    const pct = Math.round(state.progressRatio * 100);
    if (this.progressFillEl && pct !== this.lastProgressPct) {
      this.lastProgressPct = pct;
      this.progressFillEl.style.width = `${pct}%`;
    }
    if (this.muteBtnEl && state.muted !== this.lastMuted) {
      this.lastMuted = state.muted;
      this.muteBtnEl.innerHTML = state.muted ? UI_ICONS.soundOff : UI_ICONS.soundOn;
    }
    const foundKey = state.collectedSymbols.join(',');
    if (foundKey !== this.lastFoundKey) {
      this.lastFoundKey = foundKey;
      for (const id of SYMBOL_IDS) {
        this.symbolPipEls[id]?.classList.toggle('found', state.collectedSymbols.includes(id));
      }
    }
    if (this.runBtnEl && state.isRunning !== this.lastRunActive) {
      this.lastRunActive = state.isRunning;
      this.runBtnEl.classList.toggle('active', state.isRunning);
    }

    // Bearing-sorted non-overlapping waypoint distance chips (dirty-checked)
    if (this.compassEl) {
      const sorted = [...state.waypoints]
        .sort((a, b) => a.screenAngle - b.screenAngle)
        .slice(0, 3);
      const html = sorted
        .map((wp) => {
          const arrow = wp.screenAngle < -0.22 ? '◂' : wp.screenAngle > 0.22 ? '▸' : '▴';
          const icon =
            wp.id === 'sun' || wp.id === 'lotus' || wp.id === 'wheel'
              ? getSymbolSvg(wp.id, 11)
              : `<span class="diamond"></span>`;
          const cls = `compass-chip ${wp.kind} ${wp.inFront ? '' : 'offscreen'}`;
          return `<span class="${cls}">${arrow}${icon}${wp.distance}m</span>`;
        })
        .join('');
      if (html !== this.lastCompassHtml) {
        this.lastCompassHtml = html;
        this.compassEl.innerHTML = html;
      }
    }

    // Active interaction prompt (dirty-checked)
    const act = state.activeInteractable;
    const promptText = act ? (state.language === 'si' ? act.labelSi : act.labelEn) : '';
    if (this.promptEl && promptText !== this.lastPromptText) {
      this.lastPromptText = promptText;
      if (promptText) {
        this.promptEl.style.display = 'block';
        this.promptEl.textContent = promptText;
      } else {
        this.promptEl.style.display = 'none';
      }
    }
    const interactAvail = !!act && act.type !== 'gate';
    if (this.interactBtnEl && interactAvail !== this.lastInteractAvail) {
      this.lastInteractAvail = interactAvail;
      this.interactBtnEl.classList.toggle('available', interactAvail);
    }
    void t;
  }

  private updateToast(state: HUDState): void {
    if (!state.toast) {
      if (this.toastEl) {
        this.toastEl.remove();
        this.toastEl = null;
      }
      return;
    }
    if (state.toast.id === this.lastToastId && this.toastEl) return;
    this.lastToastId = state.toast.id;
    if (this.toastEl) this.toastEl.remove();
    const el = document.createElement('div');
    el.className = `toast-banner ${state.toast.kind}`;
    el.textContent = state.toast.text;
    this.root.appendChild(el);
    this.toastEl = el;
  }

  private renderPauseModal(state: HUDState, t: (typeof translations)['si']): void {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <div class="modal-kicker">${t.missionTag} • ${t.missionTitle}</div>
          <h2>${t.pauseTitle}</h2>
        </div>

        <div class="btn-row">
          <button class="btn-primary" id="btn-resume">${t.resumeGame}</button>
          <button class="btn-secondary" id="btn-pause-lang">
            ${state.language === 'si' ? 'English Language' : 'සිංහල භාෂාව'}
          </button>
        </div>

        <div>
          <div class="section-label" style="margin-bottom:6px;">${t.qualityLabel}</div>
          <div class="segmented">
            ${(['auto', 'low', 'medium', 'high'] as QualityPreference[])
              .map((q) => {
                const label =
                  q === 'auto'
                    ? t.qualityAuto
                    : q === 'low'
                      ? t.qualityLow
                      : q === 'medium'
                        ? t.qualityMedium
                        : t.qualityHigh;
                return `<button class="seg-btn ${state.quality === q ? 'active' : ''}" data-q="${q}">${label}</button>`;
              })
              .join('')}
          </div>
          <div class="fps-pill" id="pause-fps" style="margin-top:6px;">
            ${state.activeQuality.toUpperCase()} • ${state.fps} ${t.fpsLabel}
          </div>
        </div>

        <div class="character-grid">
          <button class="char-card ${state.character === 'male' ? 'selected' : ''}" id="btn-pause-male">
            <div class="char-name">${t.maleName}</div>
          </button>
          <button class="char-card ${state.character === 'female' ? 'selected' : ''}" id="btn-pause-female">
            <div class="char-name">${t.femaleName}</div>
          </button>
        </div>

        <button class="btn-secondary" id="btn-pause-restart">${t.restartGame}</button>
        <div class="title-note">${t.historicalNote}</div>
      </div>
    `;
    this.root.appendChild(backdrop);
    this.fpsEl = backdrop.querySelector('#pause-fps');

    backdrop.querySelector('#btn-resume')?.addEventListener('click', () => this.cb.onResume());
    backdrop.querySelector('#btn-pause-lang')?.addEventListener('click', () => this.cb.onLanguageToggle());
    backdrop.querySelector('#btn-pause-restart')?.addEventListener('click', () => this.cb.onRestart());
    backdrop.querySelector('#btn-pause-male')?.addEventListener('click', () => {
      this.cb.onSelectCharacter('male');
      backdrop.querySelector('#btn-pause-male')?.classList.add('selected');
      backdrop.querySelector('#btn-pause-female')?.classList.remove('selected');
    });
    backdrop.querySelector('#btn-pause-female')?.addEventListener('click', () => {
      this.cb.onSelectCharacter('female');
      backdrop.querySelector('#btn-pause-female')?.classList.add('selected');
      backdrop.querySelector('#btn-pause-male')?.classList.remove('selected');
    });
    backdrop.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pref = (btn as HTMLElement).dataset.q as QualityPreference;
        this.cb.onSelectQuality(pref);
        backdrop.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
  }

  private renderInscriptionModal(state: HUDState, t: (typeof translations)['si']): void {
    const remaining = 3 - state.collectedSymbols.length;
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <div class="modal-kicker">${t.missionTag}</div>
          <h2>${t.inscriptionModal.title}</h2>
          <div class="modal-sub">${t.inscriptionModal.subtitle}</div>
        </div>

        <p style="font-size:0.84rem;line-height:1.5;color:var(--ivory-muted);text-align:center;">
          ${t.inscriptionModal.body}
        </p>

        <div class="stone-clue-box">
          <strong>${t.inscriptionModal.clueHeading}</strong>
          ${t.inscriptionModal.clueText}
        </div>

        <div class="symbol-strip" style="justify-content:center;gap:14px;">
          ${SYMBOL_IDS.map((id) => {
            const found = state.collectedSymbols.includes(id);
            return `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;">
              <div class="symbol-pip ${found ? 'found' : ''}" style="width:38px;height:38px;">
                ${getSymbolSvg(id, 22)}
              </div>
              <span style="font-size:0.65rem;color:${found ? 'var(--gold-light)' : 'var(--ivory-dim)'}">
                ${t.symbolNames[id]}
              </span>
            </div>`;
          }).join('')}
        </div>

        <div class="btn-row">
          ${
            remaining === 0 && !state.gateUnlocked
              ? `<button class="btn-primary" id="btn-open-puzzle">${t.inscriptionModal.actionSolve}</button>`
              : remaining > 0
                ? `<div class="puzzle-hint">${t.inscriptionModal.actionNeedSymbols(remaining)}</div>`
                : ''
          }
          <button class="btn-secondary" id="btn-close-modal">${t.close}</button>
        </div>
      </div>
    `;
    this.root.appendChild(backdrop);

    backdrop.querySelector('#btn-open-puzzle')?.addEventListener('click', () => {
      this.cb.onOpenPuzzleFromInscription();
    });
    backdrop.querySelector('#btn-close-modal')?.addEventListener('click', () => {
      this.cb.onCloseModal();
    });
  }

  private renderPuzzleModal(_state: HUDState, t: (typeof translations)['si']): void {
    // Reset to an unsolved starting arrangement each time modal opens
    this.puzzleSlots = { top: 'lotus', left: 'sun', right: 'wheel' };

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <div class="modal-kicker">${t.puzzleModal.subtitle}</div>
          <h2>${t.puzzleModal.title}</h2>
          <div class="modal-sub">${t.puzzleModal.instruction}</div>
        </div>

        <div class="puzzle-dial">
          <button class="puzzle-slot slot-top" id="slot-top" aria-label="${t.puzzleModal.slotTop}"></button>
          <button class="puzzle-slot slot-left" id="slot-left" aria-label="${t.puzzleModal.slotLeft}"></button>
          <button class="puzzle-slot slot-right" id="slot-right" aria-label="${t.puzzleModal.slotRight}"></button>
        </div>

        <div class="puzzle-hint">${t.puzzleModal.hint}</div>

        <div class="modal-actions-row">
          <button class="btn-secondary" id="btn-puzzle-reset">${t.puzzleModal.reset}</button>
          <button class="btn-primary" id="btn-puzzle-verify">${t.puzzleModal.verify}</button>
        </div>

        <button class="btn-secondary" id="btn-close-puzzle">${t.close}</button>
        <div class="title-note">${t.puzzleModal.disclaimer}</div>
      </div>
    `;
    this.root.appendChild(backdrop);

    const drawSlots = () => {
      const mapping: ['top' | 'left' | 'right', string][] = [
        ['top', t.puzzleModal.slotTop],
        ['left', t.puzzleModal.slotLeft],
        ['right', t.puzzleModal.slotRight],
      ];
      for (const [key, label] of mapping) {
        const el = backdrop.querySelector(`#slot-${key}`);
        if (!el) continue;
        const sym = this.puzzleSlots[key];
        el.innerHTML = `${getSymbolSvg(sym, 28)}<span class="puzzle-slot-label">${label}</span>`;
      }
    };
    drawSlots();

    const cycle = (key: 'top' | 'left' | 'right') => {
      this.cb.onPuzzleClick();
      const idx = SYMBOL_IDS.indexOf(this.puzzleSlots[key]);
      this.puzzleSlots[key] = SYMBOL_IDS[(idx + 1) % SYMBOL_IDS.length];
      drawSlots();
    };

    backdrop.querySelector('#slot-top')?.addEventListener('click', () => cycle('top'));
    backdrop.querySelector('#slot-left')?.addEventListener('click', () => cycle('left'));
    backdrop.querySelector('#slot-right')?.addEventListener('click', () => cycle('right'));

    backdrop.querySelector('#btn-puzzle-reset')?.addEventListener('click', () => {
      this.cb.onPuzzleClick();
      this.puzzleSlots = { top: 'lotus', left: 'sun', right: 'wheel' };
      drawSlots();
    });

    backdrop.querySelector('#btn-puzzle-verify')?.addEventListener('click', () => {
      // Solution matches inscription clue: Top=Sun, Left=Wheel, Right=Lotus
      const solved =
        this.puzzleSlots.top === 'sun' &&
        this.puzzleSlots.left === 'wheel' &&
        this.puzzleSlots.right === 'lotus';
      if (solved) {
        this.cb.onPuzzleSolved();
      } else {
        this.cb.onPuzzleWrong();
      }
    });

    backdrop.querySelector('#btn-close-puzzle')?.addEventListener('click', () => {
      this.cb.onCloseModal();
    });
  }

  private renderVictoryModal(_state: HUDState, t: (typeof translations)['si']): void {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <div class="modal-kicker">${t.victoryModal.badge}</div>
          <h2>${t.victoryModal.title}</h2>
          <div class="modal-sub">${t.victoryModal.subtitle}</div>
        </div>

        <p style="font-size:0.86rem;line-height:1.55;color:var(--ivory-muted);text-align:center;">
          ${t.victoryModal.body}
        </p>

        <div class="stats-grid">
          <div class="stat-box">
            <div class="stat-value">3 / 3</div>
            <div class="stat-label">${t.victoryModal.statsSymbols}</div>
          </div>
          <div class="stat-box">
            <div class="stat-value">${t.victoryModal.areaName}</div>
            <div class="stat-label">${t.victoryModal.statsArea}</div>
          </div>
        </div>

        <div class="btn-row">
          <button class="btn-primary" id="btn-keep-exploring">${t.victoryModal.keepExploring}</button>
          <button class="btn-secondary" id="btn-play-again">${t.victoryModal.playAgain}</button>
        </div>
      </div>
    `;
    this.root.appendChild(backdrop);

    backdrop.querySelector('#btn-keep-exploring')?.addEventListener('click', () => {
      this.cb.onCloseModal();
    });
    backdrop.querySelector('#btn-play-again')?.addEventListener('click', () => {
      this.cb.onRestart();
    });
  }
}
