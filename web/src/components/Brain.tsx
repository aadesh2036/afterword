import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Minus,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useAppLanguage } from '../i18n';
import { request } from '../lib/api';
import {
  homeCamera,
  positions,
  stars,
  type Camera,
  type Vertex,
} from '../../../mobile/shared/ideas';
import { useBrain, type BrainProps } from '../../../mobile/shared/useBrain';

function Constellation({ brain, focus }: { brain: ReturnType<typeof useBrain>; focus: Vertex }) {
  const [camera, move] = useState(homeCamera);
  const drag = useRef<{
    x: number;
    y: number;
    start: Camera;
    node?: Vertex;
    dragged: boolean;
  } | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const [width, resize] = useState(450);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      resize(Math.max(260, Math.min(450, entry.contentRect.width))),
    );
    observer.observe(container.current!);
    return () => observer.disconnect();
  }, []);
  const height = Math.min(350, width);
  const { points, lines, labels, related } = positions(brain.visible, camera, width, height, focus);
  const zoom = (step: number) =>
    move({ ...camera, zoom: Math.min(2, Math.max(0.65, camera.zoom + step)) });
  return (
    <div ref={container} className="constellation">
      <svg
        viewBox={'0 0 ' + width + ' ' + height}
        className="block w-full touch-none cursor-grab active:cursor-grabbing"
        role="group"
        aria-label={brain.labels.intro}
        onPointerDown={(e) => {
          if (!e.isPrimary) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const id = (e.target as Element).closest('[data-node]')?.getAttribute('data-node');
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            start: camera,
            node: id ? brain.graph.byId.get(id) : undefined,
            dragged: false,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.isPrimary) return;
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (!d.dragged && Math.hypot(dx, dy) < 4) return;
          d.dragged = true;
          move({ ...d.start, yaw: d.start.yaw - dx * 0.011, pitch: d.start.pitch - dy * 0.011 });
        }}
        onPointerUp={(e) => {
          if (e.isPrimary) {
            const d = drag.current;
            if (d?.node && !d.dragged) brain.pick(d.node);
            drag.current = null;
          }
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        {stars.map(({ x, y, r }, i) => (
          <circle key={i} cx={x + '%'} cy={y + '%'} r={r} fill="#e6f6d2" opacity=".35" />
        ))}
        {[0, 60, 120].map((angle) => (
          <ellipse
            key={angle}
            cx={width / 2}
            cy={height / 2}
            rx={width * 0.39}
            ry={height * 0.23}
            stroke="#cef6d5"
            strokeOpacity=".13"
            strokeDasharray="2 6"
            fill="none"
            transform={'rotate(' + angle + ' ' + width / 2 + ' ' + height / 2 + ')'}
          />
        ))}
        {lines.map(({ p, q }) => {
          const on = p.node === focus || q.node === focus;
          return (
            <line
              key={p.node.id + q.node.id}
              x1={p.x}
              y1={p.y}
              x2={q.x}
              y2={q.y}
              stroke={on ? '#FBE0AC' : '#A4DCC1'}
              opacity={on ? 0.9 : 0.35}
              strokeWidth={on ? 2 : 1}
            />
          );
        })}
        {points.map(({ node, x, y, r, opacity }) => {
          const active = node === focus;
          return (
            <g
              key={node.id}
              data-node={node.id}
              transform={'translate(' + x + ' ' + y + ')'}
              className="vertex cursor-pointer"
              role="button"
              tabIndex={0}
              aria-pressed={active}
              aria-label={node.source.title + ' · ' + (node.insight || node.excerpt)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  brain.pick(node);
                }
              }}
            >
              <circle r={Math.max(17, r + 6)} fill="transparent" />
              <circle
                className="halo"
                r={r + 6}
                fill={node.source.color}
                fillOpacity={active ? 0.3 : 0.09}
                stroke={active ? '#fff' : related.has(node.id) ? node.source.color : 'none'}
              />
              <circle r={r} fill={node.source.color} opacity={active ? 1 : opacity} />
              <circle cx={-r * 0.25} cy={-r * 0.3} r={r * 0.28} fill="white" opacity=".42" />
            </g>
          );
        })}
        {labels.map((l) => (
          <text
            key={l.id}
            x={l.x}
            y={l.y}
            textAnchor="middle"
            fontWeight="700"
            fontSize="12"
            fill="#FFFEFA"
            pointerEvents="none"
          >
            {l.text}
          </text>
        ))}
      </svg>
      <div className="flex justify-center gap-2 pb-4">
        <button onClick={() => zoom(-0.15)} aria-label="−">
          <Minus size={17} />
        </button>
        <button onClick={() => move(homeCamera)}>
          <RotateCcw size={15} />
          {brain.labels.reset}
        </button>
        <button onClick={() => zoom(0.15)} aria-label="+">
          <Plus size={17} />
        </button>
      </div>
    </div>
  );
}
export function Brain(props: BrainProps) {
  const { t, locale } = useAppLanguage();
  const brain = useBrain(props, request, t, locale);
  const { focus, graph, labels: l } = brain;
  function download(all: boolean) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([brain.summary(all)], { type: 'text/markdown;charset=utf-8' }),
    );
    a.download = all ? 'afterword-ideas.md' : 'afterword-thread.md';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <section className="animate-rise">
      <header className="flex gap-3 items-center mb-5 flex-wrap">
        <button onClick={props.back} className="round" aria-label={l.back}>
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1">
          <h1 className="text-3xl">{l.title}</h1>
          {!brain.loading && (
            <p className="text-muted">
              {graph.ideas.length} {l.ideas} · {graph.links.length} {l.links}
            </p>
          )}
        </div>
        {!!graph.ideas.length && (
          <button className="solid w-full sm:w-auto" onClick={() => download(true)}>
            <Download size={18} />
            {l.all}
          </button>
        )}
      </header>
      {brain.error ? (
        <button className="solid" onClick={brain.retry}>
          {l.retry}
        </button>
      ) : brain.loading ? (
        <p role="status">{l.loading}</p>
      ) : !graph.ideas.length ? (
        <p className="surface">{l.empty}</p>
      ) : (
        <div className="grid md:grid-cols-[1.35fr_1fr] items-start gap-5">
          <div className="grid gap-3 min-w-0 md:sticky md:top-4">
            <label className="flex items-center gap-2 rounded-2xl bg-ivory px-4 border border-line focus-within:ring-2 focus-within:ring-forest">
              <Search size={17} />
              <input
                className="w-full h-12 bg-transparent !border-0 focus:outline-none"
                value={brain.query}
                onChange={(e) => brain.find(e.target.value)}
                placeholder={l.search}
                aria-label={l.search}
              />
            </label>
            {focus ? <Constellation brain={brain} focus={focus} /> : <p role="status">{l.none}</p>}
            <p className="text-sm text-muted">
              {l.intro} {brain.visible.length < graph.ideas.length && l.subset}
            </p>
          </div>
          {focus && (
            <div className="grid gap-4 min-w-0">
              <div className="surface grid gap-3">
                <div className="flex gap-3 items-center justify-between">
                  <button className="round" aria-label={l.previous} onClick={() => brain.step(-1)}>
                    <ChevronLeft />
                  </button>
                  <strong>
                    {brain.index + 1} / {brain.matches.length}
                  </strong>
                  <button className="round" aria-label={l.next} onClick={() => brain.step(1)}>
                    <ChevronRight />
                  </button>
                </div>
                <div className="animate-rise space-y-2" key={focus.id} aria-live="polite">
                  <h2 className="text-2xl">
                    <span
                      style={{ background: focus.source.color }}
                      className="inline-block w-3 h-3 rounded-full mr-2"
                    />
                    {focus.source.title}
                  </h2>
                  <p className="text-muted text-sm">
                    {[
                      focus.source.author,
                      focus.chapter,
                      new Date(focus.createdAt).toLocaleDateString(locale),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {focus.insight && (
                    <>
                      <p className="eyebrow">{l.summary}</p>
                      <p className="prose-text">{focus.insight}</p>
                    </>
                  )}
                  <p className="eyebrow">{l.excerpt}</p>
                  <p className="text-muted whitespace-pre-wrap">{focus.excerpt}</p>
                </div>
                <button className="solid" onClick={() => download(false)}>
                  <Download size={17} />
                  {l.thread}
                </button>
              </div>
              <h2 className="text-2xl">{l.links}</h2>
              {!brain.related.length && <p className="text-muted">{l.alone}</p>}
              {brain.related.map(({ node, link }) => (
                <button
                  key={node.id}
                  className="surface text-left grid gap-2 hover:border-sage"
                  onClick={() => brain.pick(node)}
                >
                  <span className="eyebrow">{l[link.relation]}</span>
                  <strong>{link.title}</strong>
                  <span>{link.explanation}</span>
                  {link.question && <span className="italic text-muted">{link.question}</span>}
                  <strong className="flex items-center gap-2 text-forest">
                    {node.source.title}
                    <ChevronRight size={16} />
                  </strong>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
