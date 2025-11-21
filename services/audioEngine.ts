import * as Tone from 'tone';

class AudioEngine {
  private synth: Tone.PolySynth | null = null;
  private reverb: Tone.Reverb | null = null;
  private feedbackDelay: Tone.FeedbackDelay | null = null;
  private isInitialized: boolean = false;

  public async initialize() {
    if (this.isInitialized) return;

    await Tone.start();

    // Create effects chain for a "spacey" sound
    this.reverb = new Tone.Reverb({
      decay: 4,
      preDelay: 0.01,
      wet: 0.4
    }).toDestination();

    this.feedbackDelay = new Tone.FeedbackDelay({
      delayTime: "8n",
      feedback: 0.3,
      wet: 0.2
    }).connect(this.reverb);

    // PolySynth with FM Synthesis for that glass/bell tone
    this.synth = new Tone.PolySynth(Tone.FMSynth, {
      maxPolyphony: 10,
      voice: {
        harmonicity: 3,
        modulationIndex: 10,
        detune: 0,
        oscillator: {
          type: "sine"
        },
        envelope: {
          attack: 0.01,
          decay: 0.1,
          sustain: 0.5,
          release: 1
        },
        modulation: {
          type: "square"
        },
        modulationEnvelope: {
          attack: 0.5,
          decay: 0,
          sustain: 1,
          release: 0.5
        }
      }
    }).connect(this.feedbackDelay);
    
    // Lower volume slightly to prevent clipping
    this.synth.volume.value = -5;

    this.isInitialized = true;
  }

  public triggerAttack(note: string | string[]) {
    if (!this.isInitialized || !this.synth) return;
    this.synth.triggerAttack(note);
  }

  public triggerRelease(note: string | string[]) {
    if (!this.isInitialized || !this.synth) return;
    this.synth.triggerRelease(note);
  }

  public releaseAll() {
    if (!this.isInitialized || !this.synth) return;
    this.synth.releaseAll();
  }
}

export const audioEngine = new AudioEngine();