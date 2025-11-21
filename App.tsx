import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Camera } from '@mediapipe/camera_utils';
import { Hands, Results } from '@mediapipe/hands';
import { audioEngine } from './services/audioEngine';
import { PianoKeys } from './components/PianoKeys';
import { HandLandmark } from './types';

// Add declarations for window globals provided by CDN
declare global {
  interface Window {
    Hands: any;
    Camera: any;
    drawConnectors: any;
    drawLandmarks: any;
    HAND_CONNECTIONS: any;
  }
}

function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isAudioReady, setIsAudioReady] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [activeKeys, setActiveKeys] = useState<string[]>([]);
  const [cameraError, setCameraError] = useState<string | null>(null);
  
  // Store key boundaries for collision detection
  // Use a ref to access current values inside the fast-firing MediaPipe callback
  const keyBoundariesRef = useRef<Map<string, DOMRect>>(new Map());
  
  // Store currently playing notes to handle "release" events
  const playingNotesRef = useRef<Set<string>>(new Set());

  const handleKeyMount = useCallback((note: string, rect: DOMRect) => {
    keyBoundariesRef.current.set(note, rect);
  }, []);

  // Initialize Audio
  const startExperience = async () => {
    try {
      await audioEngine.initialize();
      setIsAudioReady(true);
    } catch (e) {
      console.error("Audio failed to start", e);
    }
  };

  // Process Hand Results
  const onResults = useCallback((results: Results) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    
    if (!canvas || !video) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Draw Video & Hands
    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1); // Mirror effect
    
    // Draw user video slightly dimmed
    ctx.globalAlpha = 0.4;
    ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1.0;

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      // Draw Skeleton
      for (const landmarks of results.multiHandLandmarks) {
        if (window.drawConnectors) {
          window.drawConnectors(ctx, landmarks, window.HAND_CONNECTIONS, {
            color: '#06b6d4', // Cyan
            lineWidth: 2
          });
        }
        if (window.drawLandmarks) {
          window.drawLandmarks(ctx, landmarks, {
            color: '#e879f9', // Fuchsia
            radius: 3
          });
        }
      }

      // 2. Collision Detection Logic
      // We'll use the Index Finger Tip (Index 8) and Middle Finger Tip (Index 12)
      const FINGER_TIPS = [8, 12]; 
      const currentFrameNotes = new Set<string>();

      results.multiHandLandmarks.forEach((landmarks: HandLandmark[]) => {
        FINGER_TIPS.forEach((tipIndex) => {
          const tip = landmarks[tipIndex];
          
          // Convert normalized coordinates (0-1) to canvas pixel coordinates
          // Remember x is mirrored!
          const x = (1 - tip.x) * canvas.width; 
          const y = tip.y * canvas.height;

          // Draw a "cursor" at the interaction point
          ctx.beginPath();
          ctx.arc(x, y, 8, 0, 2 * Math.PI);
          ctx.fillStyle = '#fff';
          ctx.shadowColor = '#06b6d4';
          ctx.shadowBlur = 15;
          ctx.fill();

          // Check collision with keys
          keyBoundariesRef.current.forEach((rect: DOMRect, note: string) => {
            // Simple point-in-rect collision
            // Note: rect coordinates are relative to the viewport, but our canvas fills the viewport
            // We need to make sure canvas pixel mapping aligns with DOM rects.
            // Since canvas is full screen, clientX/Y roughly matches canvas x/y.
            
            if (
              x >= rect.left &&
              x <= rect.right &&
              y >= rect.top &&
              y <= rect.bottom
            ) {
              currentFrameNotes.add(note);
            }
          });
        });
      });

      // 3. Diffing: Which notes started? Which ended?
      const notesToTrigger = Array.from(currentFrameNotes).filter(n => !playingNotesRef.current.has(n));
      const notesToRelease = Array.from(playingNotesRef.current).filter(n => !currentFrameNotes.has(n));

      // Audio Actions
      if (isAudioReady) {
        if (notesToTrigger.length > 0) {
          audioEngine.triggerAttack(notesToTrigger); // Trigger array for polyphony
        }
        if (notesToRelease.length > 0) {
          audioEngine.triggerRelease(notesToRelease);
        }
      }

      // Update State
      playingNotesRef.current = currentFrameNotes;
      setActiveKeys(Array.from(currentFrameNotes));

    } else {
      // No hands detected -> release everything
      if (playingNotesRef.current.size > 0 && isAudioReady) {
        audioEngine.releaseAll();
        playingNotesRef.current.clear();
        setActiveKeys([]);
      }
    }

    ctx.restore();
  }, [isAudioReady]);

  // Initialize MediaPipe
  useEffect(() => {
    let camera: any = null;
    let hands: any = null;

    const initMediaPipe = async () => {
      if (videoRef.current && canvasRef.current && window.Hands) {
        try {
          hands = new window.Hands({
            locateFile: (file: string) => {
              return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
            }
          });

          hands.setOptions({
            maxNumHands: 2,
            modelComplexity: 1,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
          });

          hands.onResults(onResults);

          if (window.Camera) {
             camera = new window.Camera(videoRef.current, {
              onFrame: async () => {
                if (videoRef.current && hands) {
                  await hands.send({ image: videoRef.current });
                }
              },
              width: 1280,
              height: 720
            });
            await camera.start();
            setIsLoading(false);
          }
        } catch (err) {
          console.error("Error initializing MediaPipe", err);
          setCameraError("Failed to access camera or load AI models.");
          setIsLoading(false);
        }
      }
    };

    // Small timeout to wait for CDNs
    const timer = setTimeout(initMediaPipe, 1000);

    return () => {
      clearTimeout(timer);
      if (camera) camera.stop();
      if (hands) hands.close();
    };
  }, [onResults]);

  // Resize canvas to match window
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="relative w-full h-screen bg-slate-950 overflow-hidden flex flex-col items-center justify-between">
      
      {/* Hidden Video Input */}
      <video 
        ref={videoRef} 
        className="absolute opacity-0 pointer-events-none" 
        style={{ width: '1280px', height: '720px' }}
        playsInline 
      />

      {/* Interactive Canvas Overlay (Shows mirrored video + augmented reality) */}
      <canvas 
        ref={canvasRef}
        className="absolute top-0 left-0 w-full h-full z-0 object-cover"
      />

      {/* UI Overlay */}
      <div className="relative z-10 w-full h-full flex flex-col justify-between pointer-events-none">
        
        {/* Header */}
        <header className="p-8 flex justify-between items-start">
          <div>
            <h1 className="text-4xl font-bold text-white tracking-tighter font-space">
              AETHER<span className="text-cyan-400">KEYS</span>
            </h1>
            <p className="text-slate-400 text-sm mt-1 tracking-widest uppercase">Gesture Controlled Audio Interface</p>
          </div>
          <div className="glass-panel px-4 py-2 rounded-full flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isAudioReady ? 'bg-green-400 shadow-[0_0_10px_rgba(74,222,128,0.8)]' : 'bg-red-500'}`} />
            <span className="text-xs font-mono text-slate-300">
              {isAudioReady ? "SYSTEM ONLINE" : "AUDIO STANDBY"}
            </span>
          </div>
        </header>

        {/* Center Overlay for Start */}
        {!isAudioReady && !isLoading && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-auto bg-black/60 backdrop-blur-sm z-50 transition-opacity duration-500">
            <button
              onClick={startExperience}
              className="group relative px-8 py-4 bg-transparent border border-cyan-500/50 text-cyan-100 font-space text-xl tracking-widest overflow-hidden transition-all hover:border-cyan-400 hover:text-white hover:shadow-[0_0_30px_rgba(6,182,212,0.3)]"
            >
              <span className="relative z-10">INITIALIZE SYSTEM</span>
              <div className="absolute inset-0 bg-cyan-500/10 transform scale-x-0 group-hover:scale-x-100 transition-transform origin-left duration-300" />
            </button>
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950 z-50">
            <div className="flex flex-col items-center gap-4">
              <div className="w-12 h-12 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-cyan-500 font-mono text-sm animate-pulse">CALIBRATING OPTICAL SENSORS...</span>
            </div>
          </div>
        )}

        {/* Error State */}
        {cameraError && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950 z-50">
             <div className="max-w-md text-center p-6 border border-red-900 bg-red-950/30 text-red-200 rounded-lg">
               <h3 className="text-xl font-bold mb-2">Sensor Error</h3>
               <p>{cameraError}</p>
               <p className="text-sm mt-4 text-red-400">Please allow camera access and refresh.</p>
             </div>
          </div>
        )}

        {/* Piano Container - Bottom */}
        <div className="w-full pb-10 px-4 pointer-events-auto">
           {/* Instructions */}
           <div className="text-center mb-8 opacity-60 transition-opacity duration-500" style={{ opacity: isAudioReady ? 0.4 : 0 }}>
             <p className="text-xs uppercase tracking-[0.2em] text-white">
               Align fingers with keys • Pinch or Hover to Play
             </p>
           </div>
           
           {/* The Keys Component */}
           <PianoKeys 
             activeKeys={activeKeys} 
             onKeyMount={handleKeyMount}
           />
        </div>
      </div>
      
      {/* Ambient Gradient Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-indigo-950/20 via-slate-950/80 to-slate-950 pointer-events-none -z-10" />
    </div>
  );
}

export default App;