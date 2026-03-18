import { useCallback } from 'react';

const SOUNDS = {
  click: 'https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3',
  success: 'https://assets.mixkit.co/active_storage/sfx/1435/1435-preview.mp3',
  error: 'https://assets.mixkit.co/active_storage/sfx/2572/2572-preview.mp3',
  timer: 'https://assets.mixkit.co/active_storage/sfx/2573/2573-preview.mp3',
  countdown: 'https://assets.mixkit.co/active_storage/sfx/2574/2574-preview.mp3',
  win: 'https://assets.mixkit.co/active_storage/sfx/2575/2575-preview.mp3',
  ding: 'https://assets.mixkit.co/active_storage/sfx/2576/2576-preview.mp3',
};

export function useSound() {
  const play = useCallback((soundName: keyof typeof SOUNDS) => {
    const audio = new Audio(SOUNDS[soundName]);
    audio.play().catch(e => console.log('Sound play error:', e));
  }, []);

  return { play };
}
