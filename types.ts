export enum NoteType {
  NATURAL = 'NATURAL',
  SHARP = 'SHARP'
}

export interface PianoKey {
  note: string; // e.g., "C4", "D#4"
  type: NoteType;
  label: string;
  frequency: number;
}

export interface KeyState {
  [note: string]: boolean; // true if currently pressed
}

export interface Point {
  x: number;
  y: number;
}

// Simplified MediaPipe types since we are using window globals
export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export interface HandResults {
  multiHandLandmarks: HandLandmark[][];
  multiHandedness: any[];
}

export interface AudioConfig {
  oscillator: string;
  envelope: {
    attack: number;
    decay: number;
    sustain: number;
    release: number;
  };
}