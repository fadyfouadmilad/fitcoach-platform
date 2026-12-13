import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useLoading } from '../context/LoadingContext';
import { Volume2, VolumeX, ShieldAlert } from 'lucide-react';

export default function IntroAnimation() {
  const { introPlayed, completeIntro, isStandalone } = useLoading();
  const { t, i18n } = useTranslation();
  const canvasRef = useRef(null);
  const [audioMuted, setAudioMuted] = useState(true);
  const audioCtxRef = useRef(null);

  // Play Synth Swoosh/Cinematic Sound using Web Audio API
  const playSwoosh = () => {
    try {
      // Create or resume AudioContext
      if (!audioCtxRef.current) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        audioCtxRef.current = new AudioContextClass();
      }
      
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const duration = 2.8;
      const osc = ctx.createOscillator();
      const noise = ctx.createOscillator(); // Extra harmonic
      const filter = ctx.createBiquadFilter();
      const gainNode = ctx.createGain();

      osc.connect(filter);
      noise.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(ctx.destination);

      // Deep sub bass cinematic sweep
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(32, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + duration - 0.4);

      // Mid noise sweep
      noise.type = 'triangle';
      noise.frequency.setValueAtTime(90, ctx.currentTime);
      noise.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 1.8);

      // Biquad filter sweep
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(80, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(2500, ctx.currentTime + 1.8);
      filter.Q.setValueAtTime(9, ctx.currentTime);

      // Gain Envelope
      gainNode.gain.setValueAtTime(0.001, ctx.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 0.6); // Fade in
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration); // Fade out

      osc.start(ctx.currentTime);
      noise.start(ctx.currentTime);

      osc.stop(ctx.currentTime + duration);
      noise.stop(ctx.currentTime + duration);
    } catch (e) {
      console.warn('Audio Context failed to play:', e);
    }
  };

  // Toggle Sound
  const toggleSound = (e) => {
    e.stopPropagation(); // Avoid triggering skip
    const nextMuted = !audioMuted;
    setAudioMuted(nextMuted);
    
    if (!nextMuted) {
      playSwoosh();
    }
  };

  // Canvas particle drift animation
  useEffect(() => {
    if (introPlayed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let animationFrameId;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // Setup 40 tiny glowing golden particles
    const particlesCount = 40;
    const particles = [];
    for (let i = 0; i < particlesCount; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: Math.random() * 1.5 + 0.6,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -(Math.random() * 0.4 + 0.1),
        alpha: Math.random() * 0.6 + 0.2
      });
    }

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        p.y += p.vy;
        p.x += p.vx;
        // Reset when moving off screen
        if (p.y < 0) {
          p.y = canvas.height;
          p.x = Math.random() * canvas.width;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(251, 191, 36, ${p.alpha})`; // Premium Gold particles
        ctx.fill();
      });
      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      cancelAnimationFrame(animationFrameId);
    };
  }, [introPlayed]);

  // Handle completion timers
  useEffect(() => {
    if (introPlayed) return;
    
    // Play sound 0.5s after mounting if unmuted
    let audioTimer;
    if (!audioMuted) {
      audioTimer = setTimeout(() => {
        playSwoosh();
      }, 500);
    }

    // Auto-skip after 3.8s
    const autoSkipTimer = setTimeout(() => {
      completeIntro();
    }, 3800);

    return () => {
      clearTimeout(audioTimer);
      clearTimeout(autoSkipTimer);
    };
  }, [introPlayed, audioMuted, completeIntro]);

  // Determine localized Slogans
  const sloganLine1 = t('intro.slogan1');
  const sloganLine2 = t('intro.slogan2');

  return (
    <AnimatePresence>
      {!introPlayed && (
        <motion.div
          className="intro-container"
          onClick={completeIntro}
          initial={{ opacity: 1 }}
          exit={{ 
            opacity: 0,
            scale: 1.05,
            filter: 'blur(10px)',
            transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] }
          }}
        >
          {/* Glowing Canvas particles */}
          <canvas ref={canvasRef} className="intro-canvas" />

          {/* Intro cinematic content */}
          <div className="intro-content">
            {/* Logo Wrapper */}
            <motion.div 
              className="intro-logo-wrapper"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ 
                opacity: 1, 
                scale: 1.04,
                transition: { duration: 1.2, ease: [0.16, 1, 0.3, 1] } 
              }}
            >
              <div className="intro-logo-glow" />
              <img 
                src="/static/images/logo/logo_transparent.png" 
                alt="Ahmed Hashem Sabir" 
                className="intro-logo" 
              />
            </motion.div>

            {/* Brand Title */}
            <motion.span 
              className="intro-brand-name"
              initial={{ opacity: 0, y: 15 }}
              animate={{ 
                opacity: 1, 
                y: 0,
                transition: { delay: 0.7, duration: 1, ease: [0.16, 1, 0.3, 1] } 
              }}
            >
              Ahmed Hashem
            </motion.span>

            {/* Slogan details */}
            <div className="intro-slogan-wrapper">
              <motion.span 
                className="intro-slogan-line"
                initial={{ opacity: 0, filter: 'blur(5px)', y: 10 }}
                animate={{ 
                  opacity: 0.9, 
                  filter: 'blur(0px)',
                  y: 0,
                  transition: { delay: 1.4, duration: 0.8, ease: 'easeOut' }
                }}
              >
                {sloganLine1}
              </motion.span>
              <motion.span 
                className="intro-slogan-line accent"
                initial={{ opacity: 0, filter: 'blur(5px)', y: 10 }}
                animate={{ 
                  opacity: 1, 
                  filter: 'blur(0px)',
                  y: 0,
                  transition: { delay: 1.9, duration: 0.8, ease: 'easeOut' }
                }}
              >
                {sloganLine2}
              </motion.span>
            </div>
          </div>

          {/* Ambient Hint / Skip Prompt */}
          <motion.div
            style={{ position: 'absolute', bottom: '30px', left: '50%', transform: 'translateX(-50%)', color: 'rgba(255,255,255,0.35)', fontSize: '0.8rem', fontWeight: 600, letterSpacing: '0.05em' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { delay: 2.2, duration: 0.6 } }}
          >
            {t('intro.skip')}
          </motion.div>

          {/* Sound Toggle (Muted by default) */}
          <button 
            className={`intro-audio-toggle ${!audioMuted ? 'active' : ''}`}
            onClick={toggleSound}
            title={audioMuted ? t('intro.soundOn') : t('intro.soundOff')}
          >
            {audioMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            <span>{audioMuted ? t('intro.soundOff') : t('intro.soundOn')}</span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
