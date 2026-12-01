import { useEffect } from 'react';
import { useApp } from '../store/store';
import { usePath } from '../lib/router';
import { setMusicDuck, setMusicVolume, startMusic, stopMusic } from '../lib/music';
import { audio } from '../lib/sfx';

const QUIET_ROUTES = ['listening', 'speaking']; // music is silenced here so the student can hear / be heard

/** Drives the optional background music from Settings. Renders nothing. */
export function MusicController() {
  const { settings } = useApp();
  const first = usePath().split('/').filter(Boolean)[0] ?? '';
  const on = settings.music === true;

  useEffect(() => {
    if (!on) {
      stopMusic();
      return;
    }
    // Browsers block audio before a tap: start immediately if the user already interacted, otherwise on the first tap.
    const go = () => {
      audio();
      startMusic();
    };
    const active = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;
    if (active) go();
    else window.addEventListener('pointerdown', go, { once: true });
    return () => window.removeEventListener('pointerdown', go);
  }, [on]);

  useEffect(() => setMusicVolume(settings.musicVolume ?? 0.5), [settings.musicVolume]);

  // silence on listening/speaking pages; lower while the English read-aloud voice talks
  useEffect(() => {
    if (!on) return;
    const quiet = QUIET_ROUTES.includes(first);
    const poll = window.setInterval(() => setMusicDuck(quiet ? 0 : window.speechSynthesis?.speaking ? 0.15 : 1), 400);
    setMusicDuck(quiet ? 0 : 1);
    return () => window.clearInterval(poll);
  }, [on, first]);

  // pause when the tab/app is hidden
  useEffect(() => {
    if (!on) return;
    const vis = () => {
      const c = audio();
      if (!c) return;
      if (document.hidden) void c.suspend();
      else void c.resume();
    };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [on]);

  return null;
}
