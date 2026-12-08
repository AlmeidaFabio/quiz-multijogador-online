import { useEffect, useRef, useState } from 'react';
import { SoundIcon } from './icons.tsx';

type VolumeControlProps = {
  volume: number;
  onChange: (volume: number) => void;
};

const HOVER_CLOSE_DELAY_MS = 220;

export function VolumeControl({ volume, onChange }: VolumeControlProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const cancelScheduledClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openVolume = () => {
    cancelScheduledClose();
    setIsOpen(true);
  };

  const scheduleClose = () => {
    if (containerRef.current?.contains(document.activeElement)) return;
    cancelScheduledClose();
    closeTimerRef.current = window.setTimeout(() => setIsOpen(false), HOVER_CLOSE_DELAY_MS);
  };

  useEffect(() => () => cancelScheduledClose(), []);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  const percent = Math.round(volume * 100);

  return (
    <div
      className="volume-control"
      ref={containerRef}
      onMouseEnter={openVolume}
      onMouseLeave={scheduleClose}
      onFocus={openVolume}
      onBlur={(event) => {
        if (!containerRef.current?.contains(event.relatedTarget as Node)) {
          setIsOpen(false);
        }
      }}
    >
      <button
        type="button"
        className="settings-toggle"
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-controls="volume-panel"
        aria-label="Ajustar volume"
        title="Ajustar volume"
        onClick={openVolume}
      >
        <SoundIcon enabled={volume > 0} /><span>Sons</span>
      </button>
      {isOpen && (
        <div className="volume-popover" id="volume-panel" role="group" aria-label="Volume geral">
          <input
            className="volume-slider"
            type="range"
            min={0}
            max={100}
            step={1}
            value={percent}
            aria-label="Volume geral"
            aria-valuetext={`${percent}%`}
            onChange={(event) => onChange(Number(event.target.value) / 100)}
          />
          <span className="volume-value" aria-hidden="true">{percent}%</span>
        </div>
      )}
    </div>
  );
}
