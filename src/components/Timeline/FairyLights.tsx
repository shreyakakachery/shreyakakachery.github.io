import { useEffect, useRef } from "react";

interface Bulb {
  x: number;
  wireY: number;
  drop: number; // how far the bulb hangs below the wire
  radius: number;
  on: boolean;
  level: number; // 0..1, eased towards on/off so lights fade rather than snap
  nextChange: number; // seconds
}

interface StrandSpec {
  baseY: (height: number) => number;
  sag: number;
  segmentWidth: number;
  spacing: number;
  shift: number; // 0..1 of a swag, so strands don't line up
  radius: number;
  glow: number; // glow diameter in px at full brightness
  opacity: number;
}

interface Strand extends StrandSpec {
  y: number;
  anchors: number[];
  segment: number;
  bulbs: Bulb[];
}

// One swag draped across the top and one low at the bottom
const STRANDS: StrandSpec[] = [
  { baseY: () => 74, sag: 46, segmentWidth: 380, spacing: 40, shift: 0, radius: 1.5, glow: 78, opacity: 1 },
  { baseY: (h) => h - 96, sag: 44, segmentWidth: 420, spacing: 46, shift: 0.3, radius: 1.4, glow: 70, opacity: 0.9 },
];

const WIRE = "176, 146, 90";
const DIM = 0.06; // brightness of a switched-off bulb
const FADE_RATE = 1.5; // higher fades faster

// Warm-white glow sprite, drawn once and stamped for every bulb
function makeGlow(): HTMLCanvasElement {
  const size = 64;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = size;
  const g = sprite.getContext("2d")!;
  const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255, 250, 232, 1)");
  gradient.addColorStop(0.14, "rgba(255, 232, 170, 0.7)");
  gradient.addColorStop(0.4, "rgba(255, 208, 120, 0.22)");
  gradient.addColorStop(1, "rgba(255, 200, 100, 0)");
  g.fillStyle = gradient;
  g.fillRect(0, 0, size, size);
  return sprite;
}

// How long a bulb stays in its current state before randomly flipping
const holdFor = (on: boolean) => (on ? 3 + Math.random() * 8 : 1.6 + Math.random() * 7);

// Strings of tiny warm-white fairy lights that randomly switch on and off
export default function FairyLights() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = canvas?.closest("section");
    const ctx = canvas?.getContext("2d");
    if (!canvas || !section || !ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const glow = makeGlow();

    let width = 0;
    let height = 0;
    let strands: Strand[] = [];
    let frame = 0;
    let lastTime = 0;

    const build = (spec: StrandSpec, now: number): Strand => {
      const y = spec.baseY(height);
      const count = Math.max(2, Math.round(width / spec.segmentWidth));
      const segment = (width + 40) / count;
      const start = -20 - spec.shift * segment;
      const anchors = Array.from({ length: count + 2 }, (_, k) => start + k * segment);

      const bulbs: Bulb[] = [];
      for (let x = spec.spacing / 2; x < width; x += spec.spacing) {
        const k = Math.floor((x - start) / segment);
        const u = (x - anchors[k]) / segment;
        const on = Math.random() < 0.5;
        bulbs.push({
          x,
          wireY: y + spec.sag * 4 * u * (1 - u),
          drop: 4 + Math.random() * 4,
          radius: spec.radius * (0.9 + Math.random() * 0.2),
          on,
          level: on ? 1 : DIM,
          // stagger the first flips so they don't all happen together
          nextChange: now + Math.random() * holdFor(on),
        });
      }

      return { ...spec, y, anchors, segment, bulbs };
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      for (const strand of strands) {
        // wire
        ctx.strokeStyle = `rgba(${WIRE}, ${0.45 * strand.opacity})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k < strand.anchors.length - 1; k++) {
          const x = strand.anchors[k];
          ctx.moveTo(x, strand.y);
          ctx.quadraticCurveTo(x + strand.segment / 2, strand.y + strand.sag * 2, x + strand.segment, strand.y);
        }
        ctx.stroke();

        // glows add up, so overlapping lights brighten each other
        ctx.globalCompositeOperation = "lighter";
        for (const bulb of strand.bulbs) {
          const size = strand.glow * (0.55 + 0.45 * bulb.level);
          ctx.globalAlpha = bulb.level * strand.opacity;
          ctx.drawImage(glow, bulb.x - size / 2, bulb.wireY + bulb.drop - size / 2, size, size);
        }
        ctx.globalCompositeOperation = "source-over";

        // sockets and the tiny bulbs themselves
        for (const bulb of strand.bulbs) {
          const y = bulb.wireY + bulb.drop;
          ctx.globalAlpha = strand.opacity;
          ctx.strokeStyle = `rgba(${WIRE}, 0.55)`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bulb.x, bulb.wireY);
          ctx.lineTo(bulb.x, y);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 246, 220, ${0.25 + bulb.level * 0.75})`;
          ctx.beginPath();
          ctx.arc(bulb.x, y, bulb.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      strands = STRANDS.map((spec) => build(spec, performance.now() / 1000));
      draw();
    };

    const tick = (now: number) => {
      const time = now / 1000;
      const dt = Math.min(0.05, time - lastTime);
      lastTime = time;

      for (const strand of strands) {
        for (const bulb of strand.bulbs) {
          if (time >= bulb.nextChange) {
            bulb.on = !bulb.on;
            bulb.nextChange = time + holdFor(bulb.on);
          }
          const target = bulb.on ? 1 : DIM;
          bulb.level += (target - bulb.level) * Math.min(1, dt * FADE_RATE);
        }
      }

      draw();
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      if (frame || reduceMotion) return;
      lastTime = performance.now() / 1000;
      frame = requestAnimationFrame(tick);
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    // Only animate while the timeline is on screen
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) start();
      else stop();
    });

    resize();
    observer.observe(section);
    window.addEventListener("resize", resize);

    return () => {
      stop();
      observer.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="timeline__lights" aria-hidden="true" />;
}
