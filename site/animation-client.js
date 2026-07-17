import { wrapTime, getStateAtTime } from './timeline-model.js';

export class ProjectGraphAnimation {
  constructor(deps = {}) {
    this.window = deps.window;
    if (!this.window && typeof window !== 'undefined') {
      this.window = window;
    }

    this.document = deps.document;
    if (!this.document && typeof document !== 'undefined') {
      this.document = document;
    }

    this.IntersectionObserver = deps.IntersectionObserver;
    if (!this.IntersectionObserver && typeof IntersectionObserver !== 'undefined') {
      this.IntersectionObserver = IntersectionObserver;
    }

    this.performance = deps.performance;
    if (!this.performance && typeof performance !== 'undefined') {
      this.performance = performance;
    }

    this.requestAnimationFrame = deps.requestAnimationFrame;
    if (!this.requestAnimationFrame && typeof requestAnimationFrame !== 'undefined') {
      this.requestAnimationFrame = requestAnimationFrame.bind(this.window);
    }

    this.cancelAnimationFrame = deps.cancelAnimationFrame;
    if (!this.cancelAnimationFrame && typeof cancelAnimationFrame !== 'undefined') {
      this.cancelAnimationFrame = cancelAnimationFrame.bind(this.window);
    }

    this.container = null;
    this.btnPlayPause = null;
    this.txtPlayPause = null;
    this.playPauseIcon = null;
    this.btnReplay = null;
    this.timelineSeek = null;
    this.timeDisplay = null;
    this.statusLabel = null;
    this.statusExplanation = null;
    this.captionText = null;
    this.ariaLiveStatus = null;
    this.svgPacket = null;
    this.phaseButtons = [];

    this.timeMs = 0;
    this.isPlaying = false;
    this.lastFrameTime = null;
    this.animationFrameId = null;
    this.observer = null;
    this.needsResetBaseline = false;

    this.initialized = false;
    this.destroyed = false;
    this.userPlayingIntent = true;
    this.documentVisible = true;
    this.pageActive = true;
    this.windowFocused = true;
    this.viewportVisible = true;
    this.reducedMotion = false;

    this.isSceneHovered = false;
    this.isSceneFocused = false;

    this.REDUCED_MOTION_QUERY = null;

    this.CONNECTOR_SEGMENTS = {
      source: { start: 160, end: 205 },
      parse: { start: 300, end: 345 },
      skeleton: { start: 450, end: 495 },
      focus: { start: 600, end: 645 },
      result: { start: 700, end: 700 }
    };

    this.handleReducedMotionChange = this.handleReducedMotionChange.bind(this);
    this.handlePlayPauseClick = this.handlePlayPauseClick.bind(this);
    this.handleReplayClick = this.handleReplayClick.bind(this);
    this.handleSeekInput = this.handleSeekInput.bind(this);
    this.handleSeekChange = this.handleSeekChange.bind(this);
    this.handlePhaseButtonClick = this.handlePhaseButtonClick.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
    this.handleWindowBlur = this.handleWindowBlur.bind(this);
    this.handleWindowFocus = this.handleWindowFocus.bind(this);
    this.handlePageShow = this.handlePageShow.bind(this);
    this.handlePageHide = this.handlePageHide.bind(this);
    this.handleMouseEnter = this.handleMouseEnter.bind(this);
    this.handleMouseLeave = this.handleMouseLeave.bind(this);
    this.handleFocus = this.handleFocus.bind(this);
    this.handleBlur = this.handleBlur.bind(this);
    this.loop = this.loop.bind(this);
  }

  handleReducedMotionChange(e) {
    this.reducedMotion = e.matches;
    this.updatePlayPauseButton();
    this.evaluatePlaybackState();
    this.render();
  }

  handlePlayPauseClick() {
    if (!this.reducedMotion) {
      this.userPlayingIntent = !this.userPlayingIntent;
      this.evaluatePlaybackState();
    }
  }

  handleReplayClick() {
    this.replayAnimation();
  }

  handleSeekInput(e) {
    this.timeMs = Number(e.target.value);
    this.render();
  }

  handleSeekChange() {
    this.announcePhaseChange();
  }

  handlePhaseButtonClick(e) {
    const btn = e.currentTarget;
    this.timeMs = Number(btn.dataset.seekTime);
    this.announcePhaseChange();
    this.render();
  }

  handleKeyDown(e) {
    if (this.isSceneHovered || this.isSceneFocused) {
      let isEditing = false;
      if (this.document && this.document.activeElement) {
        const tag = this.document.activeElement.tagName;
        if (tag === 'INPUT' || tag === 'BUTTON') {
          isEditing = true;
        }
      }
      if (!isEditing) {
        if (e.code === 'Space') {
          e.preventDefault();
          if (!this.reducedMotion) {
            this.userPlayingIntent = !this.userPlayingIntent;
            this.evaluatePlaybackState();
          }
        }
        if (e.code === 'KeyR') {
          e.preventDefault();
          this.replayAnimation();
        }
      }
    }
  }

  handleVisibilityChange() {
    if (this.document) {
      this.documentVisible = !this.document.hidden;
    }
    this.evaluatePlaybackState();
  }

  handleWindowBlur() {
    this.windowFocused = false;
    this.evaluatePlaybackState();
  }

  handleWindowFocus() {
    this.windowFocused = true;
    this.evaluatePlaybackState();
  }

  handlePageShow() {
    this.pageActive = true;
    this.evaluatePlaybackState();
  }

  handlePageHide() {
    this.pageActive = false;
    this.evaluatePlaybackState();
  }

  handleMouseEnter() { this.isSceneHovered = true; }
  handleMouseLeave() { this.isSceneHovered = false; }
  handleFocus() { this.isSceneFocused = true; }
  handleBlur() { this.isSceneFocused = false; }

  update(deltaMs) {
    if (this.isPlaying && !this.reducedMotion) {
      this.timeMs = wrapTime(this.timeMs + deltaMs);
    }
    this.render();
  }

  render() {
    const state = getStateAtTime(this.timeMs);

    if (this.container) {
      this.container.setAttribute('data-phase', state.phase);
    }

    if (this.statusLabel) this.statusLabel.textContent = state.label.toUpperCase();
    if (this.statusExplanation) this.statusExplanation.textContent = state.explanation;
    if (this.captionText) this.captionText.textContent = state.caption;

    if (this.timelineSeek) {
      this.timelineSeek.value = Math.round(this.timeMs);
    }

    if (this.timeDisplay) {
      const seconds = (this.timeMs / 1000).toFixed(2);
      this.timeDisplay.textContent = `${seconds}s / 10.00s`;
    }

    this.phaseButtons.forEach((btn) => {
      const isActive = btn.dataset.phase === state.phase;
      btn.classList.toggle('active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'true');
      }
      if (!isActive) {
        btn.removeAttribute('aria-current');
      }
    });

    if (this.document) {
      const paths = {
        source: this.document.getElementById('path-source-parse'),
        parse: this.document.getElementById('path-parse-skeleton'),
        skeleton: this.document.getElementById('path-skeleton-focus'),
        focus: this.document.getElementById('path-focus-result')
      };
      for (const [phase, pathEl] of Object.entries(paths)) {
        if (pathEl) {
          let suffix = '';
          if (state.phase === phase) {
            suffix = '-active';
          }
          pathEl.setAttribute('marker-end', 'url(#arrow' + suffix + ')');
        }
      }
    }

    this.updatePacketPosition(state);
  }

  updatePacketPosition(state) {
    if (this.svgPacket) {
      if (this.reducedMotion) {
        this.svgPacket.style.opacity = '0';
      }
      if (!this.reducedMotion) {
        this.svgPacket.style.opacity = '1';

        const currentPhase = state.phase;
        const progress = state.phaseProgress;
        const segment = this.CONNECTOR_SEGMENTS[currentPhase];

        const currentX = segment.start + (segment.end - segment.start) * progress;
        const currentY = 125;

        this.svgPacket.setAttribute('cx', currentX);
        this.svgPacket.setAttribute('cy', currentY);
      }
    }
  }

  evaluatePlaybackState() {
    const shouldAnimate = this.initialized &&
                          !this.destroyed &&
                          this.userPlayingIntent &&
                          this.documentVisible &&
                          this.pageActive &&
                          this.windowFocused &&
                          this.viewportVisible &&
                          !this.reducedMotion;

    if (shouldAnimate) {
      this.play();
    }
    if (!shouldAnimate) {
      this.pause();
    }
  }

  play() {
    if (!this.reducedMotion) {
      if (!this.isPlaying) {
        this.isPlaying = true;
        this.updatePlayPauseButton();
        this.needsResetBaseline = true;
        if (this.animationFrameId === null && this.requestAnimationFrame) {
          this.animationFrameId = this.requestAnimationFrame(this.loop);
        }
      }
    }
  }

  pause() {
    this.isPlaying = false;
    this.updatePlayPauseButton();
    if (this.animationFrameId !== null && this.cancelAnimationFrame) {
      try {
        this.cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = null;
      } catch (err) {
      }
    }
  }

  replayAnimation() {
    this.timeMs = 0;
    this.announcePhaseChange();
    this.render();
    if (!this.reducedMotion) {
      this.userPlayingIntent = true;
    }
    this.evaluatePlaybackState();
  }

  loop() {
    this.animationFrameId = null;
    if (this.isPlaying) {
      let now = 0;
      if (this.performance) {
        now = this.performance.now();
      }
      if (this.lastFrameTime === null || this.needsResetBaseline) {
        this.lastFrameTime = now;
        this.needsResetBaseline = false;
      }
      const delta = now - this.lastFrameTime;
      this.lastFrameTime = now;
      this.update(delta);
      if (this.isPlaying && this.requestAnimationFrame && this.animationFrameId === null) {
        this.animationFrameId = this.requestAnimationFrame(this.loop);
      }
    }
  }

  announcePhaseChange() {
    const state = getStateAtTime(this.timeMs);
    if (this.ariaLiveStatus) {
      this.ariaLiveStatus.textContent = `Phase: ${state.label}. ${state.caption}`;
    }
  }

  updatePlayPauseButton() {
    if (this.btnPlayPause && this.txtPlayPause && this.playPauseIcon) {
      let disabled = false;
      let label = 'Pause animation';
      let text = 'Pause';
      let path = 'M6 19h4V5H6v14zm8-14v14h4V5h-4z';

      if (!this.isPlaying) {
        label = 'Play animation';
        text = 'Play';
        path = 'M8 5v14l11-7z';
      }

      if (this.reducedMotion) {
        disabled = true;
        label = 'Playback disabled due to reduced motion settings';
        text = 'Playback disabled';
        path = 'M8 5v14l11-7z';
      }

      this.btnPlayPause.disabled = disabled;
      this.btnPlayPause.setAttribute('aria-label', label);
      this.txtPlayPause.textContent = text;
      this.playPauseIcon.setAttribute('d', path);
    }
  }

  initialize() {
    if (!this.initialized) {
      if (!this.document) {
        throw new Error('Document dependency is not provided');
      }

      try {
        this.container = this.document.getElementById('interactive-scene');
        this.btnPlayPause = this.document.getElementById('btn-play-pause');
        this.txtPlayPause = this.document.getElementById('txt-play-pause');
        this.playPauseIcon = this.document.getElementById('play-pause-icon');
        this.btnReplay = this.document.getElementById('btn-replay');
        this.timelineSeek = this.document.getElementById('timeline-seek');
        this.timeDisplay = this.document.getElementById('time-display');
        this.statusLabel = this.document.getElementById('status-label');
        this.statusExplanation = this.document.getElementById('status-explanation');
        this.captionText = this.document.getElementById('caption-text');
        this.ariaLiveStatus = this.document.getElementById('aria-live-status');
        this.svgPacket = this.document.getElementById('svg-packet');
        this.phaseButtons = Array.from(this.document.querySelectorAll('.phase-btn'));

        const requiredElements = {
          container: this.container,
          btnPlayPause: this.btnPlayPause,
          txtPlayPause: this.txtPlayPause,
          playPauseIcon: this.playPauseIcon,
          btnReplay: this.btnReplay,
          timelineSeek: this.timelineSeek,
          timeDisplay: this.timeDisplay,
          statusLabel: this.statusLabel,
          statusExplanation: this.statusExplanation,
          captionText: this.captionText,
          ariaLiveStatus: this.ariaLiveStatus,
          svgPacket: this.svgPacket
        };

        for (const [name, element] of Object.entries(requiredElements)) {
          if (!element) {
            throw new Error(`Required element missing: ${name}`);
          }
        }

        const expectedPhases = ['source', 'parse', 'skeleton', 'focus', 'result'];
        if (this.phaseButtons.length !== 5) {
          throw new Error(`Expected exactly 5 phase buttons, found ${this.phaseButtons.length}`);
        }
        for (let i = 0; i < 5; i++) {
          const btnPhase = this.phaseButtons[i].dataset.phase;
          if (btnPhase !== expectedPhases[i]) {
            throw new Error(`Expected phase button ${i} to have data-phase="${expectedPhases[i]}", got "${btnPhase}"`);
          }
        }

        this.btnPlayPause.addEventListener('click', this.handlePlayPauseClick);
        this.btnReplay.addEventListener('click', this.handleReplayClick);
        this.timelineSeek.addEventListener('input', this.handleSeekInput);
        this.timelineSeek.addEventListener('change', this.handleSeekChange);

        this.phaseButtons.forEach((btn) => {
          btn.addEventListener('click', this.handlePhaseButtonClick);
        });

        if (this.window) {
          this.window.addEventListener('keydown', this.handleKeyDown);
          this.window.addEventListener('blur', this.handleWindowBlur);
          this.window.addEventListener('focus', this.handleWindowFocus);
          this.window.addEventListener('pageshow', this.handlePageShow);
          this.window.addEventListener('pagehide', this.handlePageHide);
        }

        this.document.addEventListener('visibilitychange', this.handleVisibilityChange);

        this.container.addEventListener('mouseenter', this.handleMouseEnter);
        this.container.addEventListener('mouseleave', this.handleMouseLeave);
        this.container.addEventListener('focus', this.handleFocus);
        this.container.addEventListener('blur', this.handleBlur);

        if (this.window) {
          this.REDUCED_MOTION_QUERY = this.window.matchMedia('(prefers-reduced-motion: reduce)');
          this.reducedMotion = this.REDUCED_MOTION_QUERY.matches;
          this.REDUCED_MOTION_QUERY.addEventListener('change', this.handleReducedMotionChange);
        }

        if (this.IntersectionObserver) {
          this.observer = new this.IntersectionObserver((entries) => {
            entries.forEach((entry) => {
              this.viewportVisible = entry.isIntersecting;
              this.evaluatePlaybackState();
            });
          }, { threshold: 0 });
          this.observer.observe(this.container);
        }

        this.initialized = true;
        this.destroyed = false;
        this.documentVisible = !this.document.hidden;
        this.pageActive = true;
        this.windowFocused = true;
        this.viewportVisible = true;

        this.updatePlayPauseButton();
        this.render();
        this.evaluatePlaybackState();

        const section = this.document.getElementById('sequence-section') || this.container.closest('.sequence-section');
        if (section) {
          section.classList.add('motion-ready');
        }
      } catch (err) {
        this.cleanup();
        throw err;
      }
    }
  }

  cleanup() {
    this.pause();

    if (this.btnPlayPause) this.btnPlayPause.removeEventListener('click', this.handlePlayPauseClick);
    if (this.btnReplay) this.btnReplay.removeEventListener('click', this.handleReplayClick);
    if (this.timelineSeek) {
      this.timelineSeek.removeEventListener('input', this.handleSeekInput);
      this.timelineSeek.removeEventListener('change', this.handleSeekChange);
    }

    if (this.phaseButtons) {
      this.phaseButtons.forEach((btn) => {
        btn.removeEventListener('click', this.handlePhaseButtonClick);
      });
    }

    if (this.window) {
      this.window.removeEventListener('keydown', this.handleKeyDown);
      this.window.removeEventListener('blur', this.handleWindowBlur);
      this.window.removeEventListener('focus', this.handleWindowFocus);
      this.window.removeEventListener('pageshow', this.handlePageShow);
      this.window.removeEventListener('pagehide', this.handlePageHide);
    }

    if (this.document) {
      this.document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }

    if (this.container) {
      this.container.removeEventListener('mouseenter', this.handleMouseEnter);
      this.container.removeEventListener('mouseleave', this.handleMouseLeave);
      this.container.removeEventListener('focus', this.handleFocus);
      this.container.removeEventListener('blur', this.handleBlur);
    }

    if (this.REDUCED_MOTION_QUERY) {
      this.REDUCED_MOTION_QUERY.removeEventListener('change', this.handleReducedMotionChange);
      this.REDUCED_MOTION_QUERY = null;
    }

    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    if (this.container && this.document) {
      const section = this.document.getElementById('sequence-section') || this.container.closest('.sequence-section');
      if (section) {
        section.classList.remove('motion-ready');
      }
    }

    this.container = null;
    this.btnPlayPause = null;
    this.txtPlayPause = null;
    this.playPauseIcon = null;
    this.btnReplay = null;
    this.timelineSeek = null;
    this.timeDisplay = null;
    this.statusLabel = null;
    this.statusExplanation = null;
    this.captionText = null;
    this.ariaLiveStatus = null;
    this.svgPacket = null;
    this.phaseButtons = [];

    this.initialized = false;
    this.destroyed = true;
    this.needsResetBaseline = false;
  }
}

let globalController = null;

export function initializeAnimation() {
  if (!globalController) {
    globalController = new ProjectGraphAnimation();
  }
  globalController.initialize();
}

export function cleanupAnimation() {
  if (globalController) {
    globalController.cleanup();
    globalController = null;
  }
}
