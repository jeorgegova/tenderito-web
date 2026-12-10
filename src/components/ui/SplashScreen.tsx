import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme';
import NuevoLogo from '../../assets/NuevoLogo.png';
import painNotebook from '../../assets/splash/pain_notebook.png';
import painScribble from '../../assets/splash/pain_scribble.png';
import painLoss from '../../assets/splash/pain_loss.png';
import painDoubt from '../../assets/splash/pain_doubt.png';
import painSlow from '../../assets/splash/pain_slow.png';
import painOverdue from '../../assets/splash/pain_overdue.png';

export interface SplashScreenProps {
  onFinish: () => void;
}

interface PainPointConfig {
  id: string;
  src: string;
  edgeSide: 'left' | 'right';
  edgeY: number;
  hoverXFactor: number;
  hoverY: number;
  tiltDeg: number;
  delay: number;
}

const PAIN_POINTS: PainPointConfig[] = [
  {
    id: 'cuadernos',
    src: painNotebook,
    edgeSide: 'left',
    edgeY: -185,
    hoverXFactor: -0.26,
    hoverY: -146,
    tiltDeg: -8,
    delay: 0,
  },
  {
    id: 'tachones',
    src: painScribble,
    edgeSide: 'right',
    edgeY: -210,
    hoverXFactor: 0.24,
    hoverY: -168,
    tiltDeg: 8,
    delay: 75,
  },
  {
    id: 'perdidas',
    src: painLoss,
    edgeSide: 'right',
    edgeY: -105,
    hoverXFactor: 0.28,
    hoverY: -96,
    tiltDeg: -5,
    delay: 150,
  },
  {
    id: 'dudas',
    src: painDoubt,
    edgeSide: 'left',
    edgeY: 110,
    hoverXFactor: -0.27,
    hoverY: 102,
    tiltDeg: 6,
    delay: 225,
  },
  {
    id: 'demoras',
    src: painSlow,
    edgeSide: 'left',
    edgeY: 215,
    hoverXFactor: -0.22,
    hoverY: 174,
    tiltDeg: -6,
    delay: 300,
  },
  {
    id: 'vencidos',
    src: painOverdue,
    edgeSide: 'right',
    edgeY: 170,
    hoverXFactor: 0.26,
    hoverY: 138,
    tiltDeg: 6,
    delay: 375,
  },
];

const LOGO_TARGET_Y = -14;

function interpolate(t: number, inputRange: number[], outputRange: number[]): number {
  if (t <= inputRange[0]) return outputRange[0];
  const last = inputRange.length - 1;
  if (t >= inputRange[last]) return outputRange[last];
  for (let i = 0; i < last; i++) {
    const x0 = inputRange[i];
    const x1 = inputRange[i + 1];
    if (t >= x0 && t <= x1) {
      const ratio = x1 === x0 ? 0 : (t - x0) / (x1 - x0);
      return outputRange[i] + (outputRange[i + 1] - outputRange[i]) * ratio;
    }
  }
  return outputRange[last];
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
}

/**
 * Splash screen animado de Tenderito (versión web):
 * - Sin sesión activa: muestra el logo en el centro y hace converger las 6 ilustraciones 3D
 *   desde los bordes hacia el logo antes de revelar el eslogan.
 * - Con sesión activa: ejecuta la versión rápida (~1.1s).
 */
export function SplashScreen({ onFinish }: SplashScreenProps) {
  const { isLoading, isAuthenticated } = useAuth();
  const [exiting, setExiting] = useState(false);
  const [mode, setMode] = useState<'pending' | 'full' | 'fast'>('pending');

  const containerRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const ripple1Ref = useRef<HTMLDivElement>(null);
  const ripple2Ref = useRef<HTMLDivElement>(null);
  const sloganRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  const isAuthenticatedRef = useRef(isAuthenticated);
  isAuthenticatedRef.current = isAuthenticated;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const sequenceStartedRef = useRef(false);

  const layout = useMemo(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 844;
    const isSmall = vw < 380;
    const isTablet = vw >= 768;
    const logoWidth = isSmall ? 182 : isTablet ? 276 : 236;
    const logoHeight = Math.round(logoWidth * 0.65);
    const iconSize = isSmall ? 64 : isTablet ? 90 : 78;
    const orbitWidth = Math.min(vw, 460);
    const edgeOffsetX = Math.min(vw / 2 + iconSize, 420);
    const verticalScale = Math.min(Math.max(vh / 760, 0.78), 1.15);
    return {
      isSmall,
      isTablet,
      logoWidth,
      logoHeight,
      iconSize,
      orbitWidth,
      edgeOffsetX,
      verticalScale,
    };
  }, []);

  // Animación de entrada del logo y resplandor
  useEffect(() => {
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const pLogo = Math.min(elapsed / 320, 1);
      const pGlow = Math.min(elapsed / 420, 1);

      const eLogo = easeOutCubic(pLogo);
      const scale = 0.72 + (1 - 0.72) * eLogo;
      if (logoRef.current) {
        logoRef.current.style.opacity = String(eLogo);
        logoRef.current.style.transform = `scale(${scale})`;
      }
      if (glowRef.current) {
        const eGlow = easeOutCubic(pGlow);
        glowRef.current.style.opacity = String(eGlow);
        glowRef.current.style.transform = `translateY(${LOGO_TARGET_Y}px) scale(${0.65 + 0.35 * eGlow})`;
      }

      if (pGlow < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Secuencia principal (rápida si autenticado, completa si no)
  useEffect(() => {
    if (isLoading || sequenceStartedRef.current) return;

    let cancelled = false;
    let rafId = 0;
    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    let waitTimer: ReturnType<typeof setTimeout> | null = null;

    const finishSplash = () => {
      if (cancelled) return;
      setExiting(true);
      const exitStart = performance.now();
      const exitTick = (now: number) => {
        if (cancelled) return;
        const p = Math.min((now - exitStart) / 300, 1);
        const e = easeOutCubic(p);
        if (containerRef.current) {
          containerRef.current.style.opacity = String(1 - e);
          containerRef.current.style.transform = `scale(${1 + 0.03 * e})`;
        }
        if (p < 1) {
          rafId = requestAnimationFrame(exitTick);
        } else {
          onFinishRef.current();
        }
      };
      rafId = requestAnimationFrame(exitTick);
    };

    const runSequence = () => {
      if (cancelled || sequenceStartedRef.current) return;
      sequenceStartedRef.current = true;
      const authenticated = isAuthenticatedRef.current;
      setMode(authenticated ? 'fast' : 'full');

      const seqStart = performance.now();

      if (authenticated) {
        const fastTick = (now: number) => {
          if (cancelled) return;
          const elapsed = now - seqStart;

          // Ripple 1 (0..520ms)
          const r1 = easeOutCubic(Math.min(elapsed / 520, 1));
          if (ripple1Ref.current) {
            ripple1Ref.current.style.opacity = String(
              interpolate(r1, [0, 0.25, 1], [0, 0.45, 0]),
            );
            ripple1Ref.current.style.transform = `translateY(${LOGO_TARGET_Y}px) scale(${0.55 + 1.5 * r1})`;
          }

          // Logo pulse (0..380ms)
          if (logoRef.current) {
            let lScale = 1;
            if (elapsed < 170) {
              lScale = 1 + 0.06 * easeOutCubic(elapsed / 170);
            } else if (elapsed < 380) {
              lScale = 1.06 - 0.06 * easeOutCubic((elapsed - 170) / 210);
            }
            logoRef.current.style.transform = `scale(${lScale})`;
          }

          // Slogan (0..300ms)
          if (sloganRef.current) {
            const sP = easeOutCubic(Math.min(elapsed / 300, 1));
            sloganRef.current.style.opacity = String(sP);
            sloganRef.current.style.transform = `translateY(${14 * (1 - sP)}px)`;
          }

          if (elapsed < 540) {
            rafId = requestAnimationFrame(fastTick);
          } else {
            holdTimer = setTimeout(finishSplash, 260);
          }
        };
        rafId = requestAnimationFrame(fastTick);
        return;
      }

      // Secuencia completa con los 6 íconos
      const totalDuration = 1860;
      const fullTick = (now: number) => {
        if (cancelled) return;
        const elapsed = now - seqStart;

        PAIN_POINTS.forEach((item, idx) => {
          const el = itemRefs.current[idx];
          if (!el) return;
          const localElapsed = Math.max(elapsed - item.delay, 0);
          const p = Math.min(localElapsed / 1220, 1);

          const startX = item.edgeSide === 'left' ? -layout.edgeOffsetX : layout.edgeOffsetX;
          const startY = item.edgeY * layout.verticalScale;
          const hoverX = item.hoverXFactor * layout.orbitWidth;
          const hoverY = item.hoverY * layout.verticalScale;

          const tx = interpolate(p, [0, 0.2, 0.48, 0.8, 1], [startX, hoverX, hoverX * 0.9, hoverX * 0.35, 0]);
          const ty = interpolate(
            p,
            [0, 0.2, 0.48, 0.8, 1],
            [startY, hoverY, hoverY * 0.9, hoverY * 0.35 + LOGO_TARGET_Y * 0.65, LOGO_TARGET_Y],
          );
          const sc = interpolate(p, [0, 0.18, 0.48, 0.82, 1], [0.72, 1.06, 1, 0.72, 0.14]);
          const op = interpolate(p, [0, 0.12, 0.55, 0.88, 1], [0, 1, 1, 0.84, 0]);
          const rot = interpolate(p, [0, 0.48, 1], [item.tiltDeg, item.tiltDeg, 0]);

          el.style.opacity = String(op);
          el.style.transform = `translate(${tx}px, ${ty}px) scale(${sc}) rotate(${rot}deg)`;
        });

        // Ondas magnéticas (desde 1080ms)
        if (elapsed >= 1080) {
          const r1Elapsed = elapsed - 1080;
          const r1 = easeOutCubic(Math.min(r1Elapsed / 620, 1));
          if (ripple1Ref.current) {
            ripple1Ref.current.style.opacity = String(
              interpolate(r1, [0, 0.25, 1], [0, 0.45, 0]),
            );
            ripple1Ref.current.style.transform = `translateY(${LOGO_TARGET_Y}px) scale(${0.55 + 1.5 * r1})`;
          }

          if (r1Elapsed >= 140) {
            const r2 = easeOutCubic(Math.min((r1Elapsed - 140) / 620, 1));
            if (ripple2Ref.current) {
              ripple2Ref.current.style.opacity = String(
                interpolate(r2, [0, 0.25, 1], [0, 0.28, 0]),
              );
              ripple2Ref.current.style.transform = `translateY(${LOGO_TARGET_Y}px) scale(${0.55 + 1.8 * r2})`;
            }
          }

          if (logoRef.current) {
            let lScale = 1;
            if (r1Elapsed < 180) {
              lScale = 1 + 0.09 * easeOutCubic(r1Elapsed / 180);
            } else if (r1Elapsed < 420) {
              lScale = 1.09 - 0.09 * easeOutCubic((r1Elapsed - 180) / 240);
            }
            logoRef.current.style.transform = `scale(${lScale})`;
          }
        }

        // Eslogan (desde 1480ms)
        if (elapsed >= 1480 && sloganRef.current) {
          const sP = easeOutCubic(Math.min((elapsed - 1480) / 360, 1));
          sloganRef.current.style.opacity = String(sP);
          sloganRef.current.style.transform = `translateY(${14 * (1 - sP)}px)`;
        }

        if (elapsed < totalDuration) {
          rafId = requestAnimationFrame(fullTick);
        } else {
          holdTimer = setTimeout(finishSplash, 620);
        }
      };

      rafId = requestAnimationFrame(fullTick);
    };

    waitTimer = setTimeout(runSequence, 320);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (waitTimer) clearTimeout(waitTimer);
      if (holdTimer) clearTimeout(holdTimer);
    };
  }, [isLoading, layout]);

  return (
    <div
      ref={containerRef}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: '#FFFFFF',
        zIndex: 99999,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
        pointerEvents: exiting ? 'none' : 'auto',
      }}>
      {/* Acentos suaves en esquinas */}
      <div
        style={{
          position: 'fixed',
          top: -110,
          right: -110,
          width: 260,
          height: 260,
          borderRadius: 130,
          backgroundColor: Colors.primaryLight,
          opacity: 0.65,
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'fixed',
          bottom: -120,
          left: -120,
          width: 280,
          height: 280,
          borderRadius: 140,
          backgroundColor: Colors.primaryLight,
          opacity: 0.55,
          pointerEvents: 'none',
        }}
      />

      {/* Escenario central */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
        }}>
        {/* Resplandor */}
        <div
          ref={glowRef}
          style={{
            position: 'absolute',
            width: 210,
            height: 210,
            borderRadius: 105,
            backgroundColor: Colors.primaryLight,
            opacity: 0,
            pointerEvents: 'none',
          }}
        />

        {/* Ondas magnéticas */}
        <div
          ref={ripple1Ref}
          style={{
            position: 'absolute',
            width: 150,
            height: 150,
            borderRadius: 75,
            border: `2.5px solid ${Colors.primary}`,
            opacity: 0,
            pointerEvents: 'none',
          }}
        />
        <div
          ref={ripple2Ref}
          style={{
            position: 'absolute',
            width: 150,
            height: 150,
            borderRadius: 75,
            border: `1.5px solid ${Colors.primaryMid}`,
            opacity: 0,
            pointerEvents: 'none',
          }}
        />

        {/* Ilustraciones 3D convergiendo */}
        {mode !== 'fast' &&
          PAIN_POINTS.map((item, idx) => (
            <div
              key={item.id}
              ref={el => {
                itemRefs.current[idx] = el;
              }}
              style={{
                position: 'absolute',
                width: layout.iconSize,
                height: layout.iconSize,
                opacity: 0,
                zIndex: 4,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
              }}>
              <img
                src={item.src}
                alt=""
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            </div>
          ))}

        {/* Logo principal */}
        <div
          ref={logoRef}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 5,
            opacity: 0,
          }}>
          <img
            src={NuevoLogo}
            alt="Tenderito"
            style={{
              width: layout.logoWidth,
              height: layout.logoHeight,
              objectFit: 'contain',
            }}
          />
        </div>

        {/* Eslogan */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
            zIndex: 6,
            pointerEvents: 'none',
            transform: `translateY(${Math.round(layout.logoHeight / 2) + 34}px)`,
          }}>
          <div
            ref={sloganRef}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '0 28px',
              opacity: 0,
              transform: 'translateY(14px)',
            }}>
            <div
              style={{
                width: 34,
                height: 3.5,
                borderRadius: 2,
                backgroundColor: Colors.primary,
                marginBottom: 12,
              }}
            />
            <div
              style={{
                fontSize: layout.isSmall ? 15 : layout.isTablet ? 19 : 16.5,
                fontWeight: 700,
                color: Colors.text,
                textAlign: 'center',
                letterSpacing: -0.2,
              }}>
              <span style={{ color: Colors.primary, fontWeight: 800 }}>Tenderito</span>
              {', tu tienda, tus cuentas'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
