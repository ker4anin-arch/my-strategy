import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

type Item = { name: string; description: string; icon: string; color: string; time: string };
type Point = { x: number; y: number; z: number };

const strategyWords = [
  'Стратегия 2029', 'ИИ-Помощник', 'Агентная экономика', 'Экосистема', 'Качество данных',
  'Доверие', 'Персонализация', 'Пилот', 'Метрика', 'Вклад', 'Команда', 'Решение',
  'Клиент', 'Сотрудник', 'Технологии', 'Инновации', 'Партнёры', 'Автономность',
  'Преадаптивность', 'Комьюнити', 'Обучение', 'Продукт', 'Сервис', 'Эффект',
  'Изменения', 'Приоритет', 'Цель', 'Риски', 'Возможности', 'Действие',
];

const updates: Item[] = [
  { name: 'Этап 1 · Пойми', description: 'Ключевые смыслы Стратегии 2029', icon: '🎯', color: '#21A038', time: 'старт' },
  { name: 'Этап 2 · Примерь на себя', description: 'Роль, задачи и контекст команды', icon: '🙋', color: '#1E86FF', time: '5 мин' },
  { name: 'Этап 3 · Переосмысли', description: 'Возможности и стоперы для твоей роли', icon: '🔄', color: '#FFB800', time: '10 мин' },
  { name: 'Этап 4 · Действуй', description: 'План на 30, 60 и 90 дней', icon: '⚡', color: '#8B5CF6', time: '15 мин' },
  { name: 'Этап 5 · Объединяй', description: 'Инициатива и командный режим', icon: '🤝', color: '#FF3D71', time: '20 мин' },
  { name: 'База знаний обновлена', description: 'Стратегия Сбера 2029 · 26 страниц', icon: '📚', color: '#00C9A7', time: 'сейчас' },
  { name: 'AI Стратег отвечает', description: 'GigaChat с проверкой цитат по источнику', icon: '✨', color: '#F59E0B', time: 'онлайн' },
  { name: 'Рабочее пространство', description: 'Аккаунты, черновики и контекст команды', icon: '🗂️', color: '#2563EB', time: 'готово' },
];

function fibonacciSphere(count: number): Point[] {
  const points: Point[] = [];
  const offset = 2 / count;
  const increment = Math.PI * (3 - Math.sqrt(5));
  for (let index = 0; index < count; index += 1) {
    const y = index * offset - 1 + offset / 2;
    const radius = Math.sqrt(Math.max(0, 1 - y * y));
    const phi = index * increment;
    points.push({ x: Math.cos(phi) * radius, y, z: Math.sin(phi) * radius });
  }
  return points;
}

// Слово «ТЫ» рисуется на невидимом canvas и превращается в набор точек: в них и
// слетается облако слов, поэтому финальный кадр — это буквы, собранные из смыслов.
function glyphPoints(count: number): Point[] {
  const canvas = document.createElement('canvas');
  const width = 900;
  const height = 420;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return [];
  context.fillStyle = '#000';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '800 300px "Inter", "Manrope", system-ui, sans-serif';
  context.fillText('ТЫ', width / 2, height / 2 + 10);
  const { data } = context.getImageData(0, 0, width, height);
  const samples: Point[] = [];
  const step = 7;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      if (data[(y * width + x) * 4 + 3] > 140) {
        samples.push({ x: (x - width / 2) / width, y: (y - height / 2) / height, z: 0 });
      }
    }
  }
  if (!samples.length) return [];
  const result: Point[] = [];
  for (let index = 0; index < count; index += 1) {
    result.push(samples[Math.floor((index / count) * samples.length)]);
  }
  return result;
}

const smoothstep = (edge0: number, edge1: number, value: number) => {
  const x = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return x * x * (3 - 2 * x);
};

export function Landing({ onFinish }: { onFinish: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const driver = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const orb = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const [captionOn, setCaptionOn] = useState(false);
  const [glyphOn, setGlyphOn] = useState(false);
  const [ready, setReady] = useState(false);
  const captionRef = useRef(false);
  const glyphRef = useRef(false);

  const words = useMemo(() => {
    const count = typeof window !== 'undefined' && window.innerWidth < 700 ? 56 : 110;
    const sphere = fibonacciSphere(count);
    const glyph = glyphPoints(count);
    return sphere.map((point, index) => ({
      point,
      target: glyph[index] ?? { x: 0, y: 0, z: 0 },
      label: strategyWords[index % strategyWords.length],
      weight: (index % 5) + 1,
    }));
  }, []);

  useEffect(() => {
    const element = driver.current;
    const holder = orb.current;
    if (!element || !holder) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const spans = Array.from(holder.children) as HTMLElement[];
    const glyph = words.map(word => word.target);
    let frame = 0;
    let angle = 0;

    const paint = () => {
      const rect = element.getBoundingClientRect();
      const scrolled = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height - window.innerHeight)));
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const radius = Math.min(viewportWidth, viewportHeight * 1.15) * 0.40;
      const focal = 900;
      angle += reduce ? 0 : 0.0038;

      const appeared = smoothstep(0.14, 0.42, scrolled);
      const morph = smoothstep(0.62, 0.92, scrolled);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      spans.forEach((span, index) => {
        const word = words[index];
        const rotatedX = word.point.x * cos - word.point.z * sin;
        const rotatedZ = word.point.x * sin + word.point.z * cos;
        const depth = rotatedZ;
        const perspective = focal / (focal + depth * radius);
        const cloudX = rotatedX * radius * perspective;
        const cloudY = word.point.y * radius * perspective;

        const targetX = (glyph[index]?.x ?? 0) * viewportWidth * (viewportWidth < 700 ? 1.9 : 1.12);
        const targetY = (glyph[index]?.y ?? 0) * viewportHeight * (viewportWidth < 700 ? 1.5 : 1.18);

        const x = cloudX * (1 - morph) + targetX * morph;
        const y = cloudY * (1 - morph) + targetY * morph;
        const scale = (0.55 + perspective * 0.55) * (1 - morph * 0.62) * (1 + appeared * 0.15);
        const opacity = appeared * (0.55 + perspective * 0.45) * (1 - morph * 0.6);

        span.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        span.style.opacity = opacity.toFixed(3);
      });

      if (title.current) {
        const fade = 1 - smoothstep(0.02, 0.3, scrolled);
        title.current.style.opacity = fade.toFixed(3);
        title.current.style.transform = `translate3d(0, ${(-scrolled * 120).toFixed(1)}px, 0) scale(${(1 + scrolled * 0.28).toFixed(3)})`;
        title.current.style.filter = `blur(${(scrolled * 14).toFixed(1)}px)`;
      }
      if (hint.current) hint.current.style.opacity = (1 - smoothstep(0.02, 0.16, scrolled)).toFixed(3);
      const showGlyph = scrolled > 0.72;
      if (showGlyph !== glyphRef.current) {
        glyphRef.current = showGlyph;
        setGlyphOn(showGlyph);
      }
      const showCaption = scrolled > 0.9;
      if (showCaption !== captionRef.current) {
        captionRef.current = showCaption;
        setCaptionOn(showCaption);
      }
      frame = requestAnimationFrame(paint);
    };

    frame = requestAnimationFrame(paint);
    setReady(true);
    return () => cancelAnimationFrame(frame);
  }, [words]);

  const enter = () => {
    window.localStorage.setItem('my-strategy.landing.v1', 'done');
    onFinish();
  };

  return <div className="landing" ref={root} style={{ opacity: ready ? 1 : 0 }}>
    <div className="landing-driver" ref={driver}>
    <div className="landing-stage" ref={stage}>
      <header className="landing-bar">
        <span className="brand"><span className="sber"><span className="sber-mark"><Sparkles size={12} /></span>СБЕР</span><strong>Моя стратегия</strong></span>
        <button className="landing-skip" onClick={enter}>Пропустить <ArrowRight size={16} /></button>
      </header>

      <div className="landing-scene">
        <h1 className="landing-title" ref={title} aria-hidden="true">СБЕР</h1>
        <div className={'landing-glyph' + (glyphOn ? ' visible' : '')} aria-hidden="true">ТЫ</div>
        <div className="landing-orb" ref={orb} aria-hidden="true">
          {words.map((word, index) => <span key={index} className={'orb-word w' + word.weight}>{word.label}</span>)}
        </div>
      </div>

      <div className={'landing-caption' + (captionOn ? ' visible' : '')}>
        <p className="landing-kicker">Стратегия 2029</p>
        <h2>Стратегия — это ты</h2>
        <p className="landing-lead">Пойми смыслы, примерь на себя, найди свой вклад и собери план на 90 дней.</p>
        <button className="action landing-cta" onClick={enter}>Начать путь <ArrowRight size={18} /></button>
      </div>

      <div className="landing-hint" ref={hint} aria-hidden="true"><span />Листай</div>
    </div>
    </div>

    <section className="landing-feed" aria-label="Этапы и обновления">
      <div className="landing-feed-copy">
        <p className="landing-kicker">Путь и обновления</p>
        <h2>Пять этапов, которые собирают твой вклад</h2>
        <p>Каждый этап — небольшой шаг: понять, примерить, переосмыслить, действовать, объединить. База знаний и AI Стратег подключаются по ходу.</p>
      </div>
      <div className="landing-feed-list">
        <div className="feed-track">
          {[...updates, ...updates].map((item, index) => <FeedCard item={item} key={index} />)}
        </div>
      </div>
    </section>
  </div>;
}

function FeedCard({ item }: { item: Item }) {
  return <figure className="feed-card">
    <span className="feed-icon" style={{ background: item.color }}>{item.icon}</span>
    <figcaption>
      <strong>{item.name}</strong>
      <small>{item.time}</small>
      <p>{item.description}</p>
    </figcaption>
  </figure>;
}
