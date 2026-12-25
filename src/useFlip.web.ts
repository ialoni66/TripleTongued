import { ComponentRef, useRef } from 'react';
import { View } from 'react-native';

const HALF_MS = 130;
const OPEN = 'scaleX(1)';
const SHUT = 'scaleX(0)';

/**
 * The web version of useFlip. The browser runs the animation itself, so it stays
 * smooth; driving it from JavaScript a frame at a time stutters on a phone.
 */
export function useFlip() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const busy = useRef(false);

  const flip = (change: () => void) => {
    // On the web a View ref is the page element itself.
    const card = ref.current as unknown as HTMLElement | null;
    if (!card?.animate) return change();
    if (busy.current) return;
    busy.current = true;

    const closing = card.animate([{ transform: OPEN }, { transform: SHUT }], {
      duration: HALF_MS,
      easing: 'ease-in',
      fill: 'forwards',
    });
    closing.onfinish = () => {
      change();
      const opening = card.animate([{ transform: SHUT }, { transform: OPEN }], {
        duration: HALF_MS,
        easing: 'ease-out',
      });
      closing.cancel();
      opening.onfinish = () => {
        busy.current = false;
      };
    };
  };

  return { ref, flip, style: undefined };
}
