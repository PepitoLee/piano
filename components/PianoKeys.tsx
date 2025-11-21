import React, { useRef, useEffect } from 'react';
import { PianoKey, NoteType } from '../types';

interface PianoKeysProps {
  activeKeys: string[];
  onKeyMount: (note: string, rect: DOMRect) => void;
}

// 1.5 Octaves configuration
const KEYS_CONFIG: PianoKey[] = [
  { note: "C3", type: NoteType.NATURAL, label: "C", frequency: 130.81 },
  { note: "C#3", type: NoteType.SHARP, label: "", frequency: 138.59 },
  { note: "D3", type: NoteType.NATURAL, label: "D", frequency: 146.83 },
  { note: "D#3", type: NoteType.SHARP, label: "", frequency: 155.56 },
  { note: "E3", type: NoteType.NATURAL, label: "E", frequency: 164.81 },
  { note: "F3", type: NoteType.NATURAL, label: "F", frequency: 174.61 },
  { note: "F#3", type: NoteType.SHARP, label: "", frequency: 185.00 },
  { note: "G3", type: NoteType.NATURAL, label: "G", frequency: 196.00 },
  { note: "G#3", type: NoteType.SHARP, label: "", frequency: 207.65 },
  { note: "A3", type: NoteType.NATURAL, label: "A", frequency: 220.00 },
  { note: "A#3", type: NoteType.SHARP, label: "", frequency: 233.08 },
  { note: "B3", type: NoteType.NATURAL, label: "B", frequency: 246.94 },
  { note: "C4", type: NoteType.NATURAL, label: "C", frequency: 261.63 },
  { note: "C#4", type: NoteType.SHARP, label: "", frequency: 277.18 },
  { note: "D4", type: NoteType.NATURAL, label: "D", frequency: 293.66 },
  { note: "D#4", type: NoteType.SHARP, label: "", frequency: 311.13 },
  { note: "E4", type: NoteType.NATURAL, label: "E", frequency: 329.63 },
];

export const PianoKeys: React.FC<PianoKeysProps> = ({ activeKeys, onKeyMount }) => {
  const keysRef = useRef<HTMLDivElement>(null);

  // Recalculate positions on resize
  useEffect(() => {
    const handleResize = () => {
      if (keysRef.current) {
        const keyElements = Array.from(keysRef.current.querySelectorAll('[data-note]')) as HTMLElement[];
        keyElements.forEach((el) => {
          const note = el.getAttribute('data-note');
          if (note) {
            onKeyMount(note, el.getBoundingClientRect());
          }
        });
      }
    };

    window.addEventListener('resize', handleResize);
    // Initial calculation delay to ensure render
    setTimeout(handleResize, 500); 
    return () => window.removeEventListener('resize', handleResize);
  }, [onKeyMount]);

  return (
    <div className="relative w-full max-w-5xl mx-auto h-64 perspective-container">
      {/* Angled Plane Container */}
      <div 
        ref={keysRef}
        className="relative flex justify-center items-end h-full transform rotate-x-12 transform-style-3d"
        style={{ transform: 'rotateX(25deg) translateY(20px)' }}
      >
        {KEYS_CONFIG.map((key, index) => {
          const isActive = activeKeys.includes(key.note);
          const isNatural = key.type === NoteType.NATURAL;
          
          // Determine styles based on key type
          const baseClasses = "key-3d relative border-b-4 rounded-b-lg transition-all duration-75 cursor-pointer select-none";
          const colorClasses = isNatural 
            ? `bg-slate-200 border-slate-400 h-64 w-16 z-10 text-slate-900` 
            : `bg-slate-900 border-black h-40 w-10 -ml-5 -mr-5 z-20 text-white`;
          
          const activeClasses = isActive 
            ? (isNatural 
                ? "bg-cyan-300 border-cyan-500 neon-glow translate-y-2 scale-y-95" 
                : "bg-fuchsia-500 border-fuchsia-700 neon-glow translate-y-2 scale-y-95")
            : "";

          return (
            <div
              key={key.note}
              data-note={key.note}
              className={`${baseClasses} ${colorClasses} ${activeClasses} flex flex-col justify-end items-center pb-4 shadow-2xl`}
              style={{
                // Subtle spacing adjustment
                marginRight: isNatural ? '2px' : '0',
                marginLeft: isNatural ? '2px' : '0',
              }}
            >
              {isActive && (
                <div className={`absolute bottom-0 w-full h-32 bg-gradient-to-t from-${isNatural ? 'cyan-400' : 'fuchsia-500'} to-transparent opacity-30 pointer-events-none rounded-b-lg`} />
              )}
              <span className="text-xs font-bold opacity-70">{key.label}</span>
            </div>
          );
        })}
      </div>
      
      {/* Reflection/Ground Plane */}
      <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-slate-900 to-transparent opacity-80 blur-xl pointer-events-none transform translate-y-10" />
    </div>
  );
};