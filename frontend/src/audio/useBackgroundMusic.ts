import { useCallback, useEffect, useState } from 'react'
import { backgroundMusic, loadMusicEnabled } from './backgroundMusic'

declare global {
  interface Window {
    __ulybkaMusic?: typeof backgroundMusic
  }
}

export function useBackgroundMusic() {
  const [musicEnabled, setMusicEnabledState] = useState(loadMusicEnabled)

  useEffect(() => {
    backgroundMusic.init()
    window.__ulybkaMusic = backgroundMusic
  }, [])

  const setMusicEnabled = useCallback((enabled: boolean) => {
    setMusicEnabledState(enabled)
    backgroundMusic.setEnabled(enabled)
  }, [])

  return { musicEnabled, setMusicEnabled }
}
