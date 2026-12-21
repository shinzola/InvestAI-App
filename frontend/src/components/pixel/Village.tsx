import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PLANT_STAGES, plantStage, scene } from '../../lib/pixel/scene';
import type { PixelImage } from '../../lib/pixel/painter';
import { useTheme } from '../../contexts/ThemeContext';
import { Sprite } from './Sprite';

const HEIGHT = 116; // pixels lógicos
const GROUND = 34;

export interface VillagePlant { id: string; name: string; progressPct: number }

export interface VillagePlace {
  title: string;
  value: string;
  to?: string;
}

interface VillageProps {
  planning?: VillagePlace & { allPaid: boolean; hasPending: boolean };
  income?: VillagePlace;
  goals?: VillagePlace & { plants: VillagePlant[] };
  portfolio?: VillagePlace & { floors: number };
  /** Placa do lote vazio, quando metas e carteira estão fora da navegação. */
  locked?: VillagePlace;
  /** 0 a 100: quanto menor, mais nuvens. */
  health?: number;
  onRobot?: () => void;
  bubble?: ReactNode;
  children?: ReactNode;
  height?: number;
}

const layer = (image: PixelImage, scale: number): CSSProperties => ({
  backgroundImage: `url(${image.url})`,
  backgroundSize: `${image.w * scale}px ${image.h * scale}px`,
  height: image.h * scale,
});

/**
 * A vila: cada construção é um módulo e reflete o dado dele. O tema escuro é a
 * noite, e clicar no sol ou na lua troca o tema.
 */
export function Village({
  planning, income, goals, portfolio, locked, health = 80, onRobot, bubble, children, height = HEIGHT,
}: VillageProps) {
  const { theme, toggle } = useTheme();
  const night = theme === 'dark';
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(3);
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setScale(el.clientWidth >= 900 ? 3 : 2);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBlink(true);
      window.setTimeout(() => setBlink(false), 160);
    }, 3600);
    return () => window.clearInterval(timer);
  }, []);

  const s = scale;
  const cloud = night ? scene.cloudNight() : scene.cloudDay();
  const clouds = health >= 80 ? 2 : health >= 60 ? 4 : 6;

  return (
    <div ref={box} className="village" style={{ height: height * s, '--s': s } as CSSProperties}>
      {night && <div className="layer" style={{ ...layer(scene.stars(), s), top: 0 }} aria-hidden />}
      {Array.from({ length: clouds }, (_, i) => (
        <div
          key={i}
          aria-hidden
          className="cloud"
          style={{
            left: `${(i * 37 + 30) % 92}%`,
            top: ((i * 13) % 34 + 6) * s,
            '--drift': `${(i % 2 ? -1 : 1) * (24 + i * 8) * s}px`,
            '--dur': `${46 + i * 13}s`,
          } as CSSProperties}
        >
          <Sprite image={cloud} scale={s} />
        </div>
      ))}
      <button
        type="button"
        onClick={toggle}
        className="absolute"
        style={{ right: 12 * s, top: 6 * s }}
        aria-label={night ? 'Amanhecer: usar tema claro' : 'Anoitecer: usar tema escuro'}
        title={night ? 'Amanhecer (tema claro)' : 'Anoitecer (tema escuro)'}
      >
        <Sprite image={night ? scene.moon() : scene.sun()} scale={s} />
      </button>
      <div className="layer" style={{ ...layer(night ? scene.hillsNight() : scene.hillsDay(), s), bottom: 38 * s }} aria-hidden />
      <div className="layer" style={{ ...layer(night ? scene.groundNight() : scene.groundDay(), s), bottom: 0 }} aria-hidden />

      <div className="absolute inset-0 overflow-x-auto overflow-y-hidden pointer-events-none [&_.thing]:pointer-events-auto">
        <div className="relative h-full flex items-end justify-around px-2" style={{ minWidth: 238 * 2 }}>
          {planning && (
            <Place {...planning} scale={s}>
              <Sprite image={scene.house(planning.allPaid, planning.hasPending)} scale={s} />
            </Place>
          )}
          {income && (
            <Place {...income} scale={s}>
              <Sprite image={scene.stall()} scale={s} />
            </Place>
          )}
          <div className="relative" style={{ paddingBottom: (GROUND - 8) * s }}>
            {bubble && s === 3 && (
              <div className="bubble absolute left-1/2 -translate-x-1/2 w-60 text-sm" style={{ bottom: GROUND * s + 30 * s + 42 }}>
                {bubble}
                <span aria-hidden className="absolute left-1/2 top-full -ml-1 mt-0.5 h-2 w-2 bg-[#1b2a41]" />
                <span aria-hidden className="absolute left-1/2 top-full -ml-0.5 mt-4 h-1.5 w-1.5 bg-[#1b2a41]" />
              </div>
            )}
            {onRobot ? (
              <button type="button" className="thing" onClick={onRobot} aria-label="Falar com o assistente" title="Falar com o assistente">
                <Sprite image={blink ? scene.robotBlink() : scene.robot()} scale={s} className="bob" />
              </button>
            ) : (
              <div className="thing"><Sprite image={blink ? scene.robotBlink() : scene.robot()} scale={s} className="bob" /></div>
            )}
          </div>
          {goals && (
            <Place {...goals} scale={s}>
              <span className="flex items-end">
                {(goals.plants.length ? goals.plants.slice(0, 4) : [{ id: 'vazio', name: 'Canteiro livre', progressPct: 0 }]).map((g) => {
                  const stage = plantStage(g.progressPct);
                  return (
                    <span key={`${g.id}-${stage}`} className="sprout-in" title={`${g.name}: ${Math.round(g.progressPct)}% · ${PLANT_STAGES[stage]}`}>
                      <Sprite image={scene.plant(stage)} scale={s} />
                    </span>
                  );
                })}
              </span>
            </Place>
          )}
          {portfolio && (
            <Place {...portfolio} scale={s}>
              <Sprite image={scene.tower(portfolio.floors)} scale={s} />
            </Place>
          )}
          {locked && (
            <Place {...locked} scale={s}>
              <Sprite image={scene.sign()} scale={s} />
            </Place>
          )}
        </div>
      </div>
      {children && <div className="absolute left-4 top-3 sm:left-6 sm:top-5 max-w-[62%]">{children}</div>}
    </div>
  );
}

function Place({ title, value, to, scale, children }: VillagePlace & { scale: number; children: ReactNode }) {
  const content = (
    <>
      {children}
      <span className="flex items-center" style={{ height: GROUND * scale - 6 }}>
        <span className="plaque">
          <span className="block font-semibold text-[0.8125rem] sm:text-sm leading-tight">{title}</span>
          <span className="block num text-[0.8125rem] sm:text-sm leading-tight whitespace-nowrap">{value}</span>
        </span>
      </span>
    </>
  );
  return to
    ? <Link to={to} className="thing">{content}</Link>
    : <div className="thing">{content}</div>;
}
