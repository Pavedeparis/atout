import { useCallback, useEffect, useRef } from 'react';
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';

export interface UseSwipeOptions {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  /** Distance horizontale minimale, en pixels, pour valider le geste. */
  threshold?: number;
}

export interface SwipeHandlers {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onClickCapture: (event: ReactMouseEvent<HTMLElement>) => void;
}

interface GestureStart {
  pointerId: number;
  x: number;
  y: number;
}

/** Durée pendant laquelle le clic suivant un swipe est ignoré. */
const CLICK_SUPPRESSION_MS = 350;

/**
 * Détecte un balayage horizontal sur un élément et déclenche l'action
 * correspondante. Le geste est ignoré s'il est trop court ou surtout vertical,
 * pour laisser le défilement de la page intact. Un clic consécutif à un swipe
 * est neutralisé afin de ne pas ouvrir la carte par erreur.
 */
export function useSwipe({
  onSwipeLeft,
  onSwipeRight,
  threshold = 48,
}: UseSwipeOptions): SwipeHandlers {
  const gesture = useRef<GestureStart | null>(null);
  const suppressClickUntil = useRef(0);
  const callbacks = useRef({ onSwipeLeft, onSwipeRight });
  const stopListening = useRef<(() => void) | null>(null);

  useEffect(() => {
    callbacks.current = { onSwipeLeft, onSwipeRight };
  }, [onSwipeLeft, onSwipeRight]);

  const clearListeners = useCallback(() => {
    stopListening.current?.();
    stopListening.current = null;
  }, []);

  useEffect(() => clearListeners, [clearListeners]);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) {
        return;
      }

      clearListeners();
      gesture.current = {
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };

      const handlePointerUp = (upEvent: PointerEvent) => {
        clearListeners();
        const start = gesture.current;
        gesture.current = null;

        if (!start || upEvent.pointerId !== start.pointerId) {
          return;
        }

        const deltaX = upEvent.clientX - start.x;
        const deltaY = upEvent.clientY - start.y;

        if (
          Math.abs(deltaX) < threshold ||
          Math.abs(deltaX) <= Math.abs(deltaY) * 1.2
        ) {
          return;
        }

        suppressClickUntil.current = Date.now() + CLICK_SUPPRESSION_MS;

        if (deltaX < 0) {
          callbacks.current.onSwipeLeft?.();
        } else {
          callbacks.current.onSwipeRight?.();
        }
      };

      const handlePointerCancel = () => {
        clearListeners();
        gesture.current = null;
      };

      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handlePointerCancel);
      stopListening.current = () => {
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handlePointerCancel);
      };
    },
    [clearListeners, threshold],
  );

  const onClickCapture = useCallback(
    (event: ReactMouseEvent<HTMLElement>) => {
      if (Date.now() >= suppressClickUntil.current) {
        return;
      }

      suppressClickUntil.current = 0;
      event.preventDefault();
      event.stopPropagation();
    },
    [],
  );

  return { onPointerDown, onClickCapture };
}
