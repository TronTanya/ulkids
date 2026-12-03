import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import musicUrl from '../assets/ulybka-background.mp3'

export const MUSIC_PREF_KEY = 'ulybka.music.enabled'
export const MUSIC_VOLUME = 0.2

export function loadMusicEnabled(): boolean {
  try {
    const raw = localStorage.getItem(MUSIC_PREF_KEY)
    if (raw === null) return true
    return raw === 'true'
  } catch {
    return true
  }
}

export function saveMusicEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(MUSIC_PREF_KEY, String(enabled))
  } catch {
    /* ignore quota / private mode */
  }
}

/**
 * Single shared HTMLAudioElement for the whole app so tab / dialog
 * changes never remount or reset playback position.
 */
class BackgroundMusicPlayer {
  private audio: HTMLAudioElement | null = null
  private enabled = true
  private available = true
  private unlocked = false
  private pausedByBackground = false
  private interactionBound = false
  private lifecycleBound = false
  private removeInteraction: (() => void) | null = null

  init(): void {
    if (!this.audio && this.available) {
      try {
        const el = new Audio(musicUrl)
        el.loop = true
        el.preload = 'auto'
        el.volume = MUSIC_VOLUME
        el.addEventListener('error', () => {
          this.available = false
        })
        this.audio = el
      } catch {
        this.available = false
      }
    }

    this.enabled = loadMusicEnabled()
    this.bindLifecycleOnce()
    this.bindInteractionUnlockOnce()

    if (this.enabled) {
      void this.tryPlay()
    }
  }

  getEnabled(): boolean {
    return this.enabled
  }

  isAvailable(): boolean {
    return this.available
  }

  /** Read-only snapshot for tests / diagnostics. */
  getSnapshot() {
    const el = this.audio
    return {
      available: this.available,
      enabled: this.enabled,
      unlocked: this.unlocked,
      pausedByBackground: this.pausedByBackground,
      hasAudio: !!el,
      paused: el?.paused ?? true,
      loop: el?.loop ?? false,
      volume: el?.volume ?? 0,
      currentTime: el?.currentTime ?? 0,
      src: el?.src ? el.src.slice(-40) : '',
    }
  }

  /** Shared by Cap appStateChange and web visibilitychange. */
  handleAppActive(isActive: boolean): void {
    if (isActive) this.onForeground()
    else this.onBackground()
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    saveMusicEnabled(enabled)
    if (!enabled) {
      this.pausedByBackground = false
      this.audio?.pause()
      return
    }
    // Toggle on = retry playback from the same position (user gesture).
    void this.tryPlay()
  }

  private async tryPlay(): Promise<void> {
    if (!this.available || !this.enabled || !this.audio) return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return
    }
    try {
      await this.audio.play()
      this.unlocked = true
      this.pausedByBackground = false
      this.detachInteractionUnlock()
    } catch {
      // Autoplay blocked — keep waiting for a gesture or music toggle.
    }
  }

  private bindInteractionUnlockOnce(): void {
    if (this.interactionBound) return
    this.interactionBound = true

    const onInteract = () => {
      if (!this.enabled || this.unlocked) return
      void this.tryPlay()
    }

    window.addEventListener('pointerdown', onInteract)
    window.addEventListener('keydown', onInteract)
    this.removeInteraction = () => {
      window.removeEventListener('pointerdown', onInteract)
      window.removeEventListener('keydown', onInteract)
    }
  }

  private detachInteractionUnlock(): void {
    this.removeInteraction?.()
    this.removeInteraction = null
  }

  private bindLifecycleOnce(): void {
    if (this.lifecycleBound) return
    this.lifecycleBound = true

    // App-lifetime singleton: one Cap listener on native, else one visibility listener.
    if (Capacitor.isNativePlatform()) {
      void CapApp.addListener('appStateChange', ({ isActive }) => {
        this.handleAppActive(isActive)
      })
      return
    }

    document.addEventListener('visibilitychange', () => {
      this.handleAppActive(document.visibilityState === 'visible')
    })
  }

  private onBackground(): void {
    if (!this.audio || this.audio.paused) return
    this.pausedByBackground = true
    this.audio.pause()
  }

  private onForeground(): void {
    if (!this.enabled || !this.pausedByBackground) return
    this.pausedByBackground = false
    void this.tryPlay()
  }
}

export const backgroundMusic = new BackgroundMusicPlayer()
