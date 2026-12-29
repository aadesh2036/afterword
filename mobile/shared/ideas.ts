export type Idea = {
  id: string;
  book: string;
  createdAt: string;
  chapter?: string;
  insight?: string;
  excerpt: string;
};
export type Link = {
  left: string;
  right: string;
  title: string;
  explanation: string;
  question?: string;
  relation: 'shared' | 'contrast' | 'complement' | 'application';
};
export type IdeaPage = { nodes: Idea[]; edges: Link[]; next: string | null };
export type SourceBook = { _id: string; title: string; author?: string };
type Translate = (en: string, hi: string, mr: string) => string;
const colors = ['#F9C97D', '#9FDCC4', '#F59D85', '#ABC7FA', '#C4DB8F', '#D6B8F3'];

export function indexIdeas(nodes: Idea[], edges: Link[], books: SourceBook[]) {
  const sources = new Map(books.map((b, i) => [b._id, { ...b, color: colors[i % colors.length] }]));
  const ideas = nodes.flatMap((node) => {
    const source = sources.get(node.book);
    return source ? [{ ...node, source, links: [] as Link[] }] : [];
  });
  const byId = new Map(ideas.map((n) => [n.id, n]));
  const links = edges.filter((edge) => {
    const a = byId.get(edge.left),
      b = byId.get(edge.right);
    if (!a || !b) return false;
    a.links.push(edge);
    b.links.push(edge);
    return true;
  });
  ideas.sort((a, b) => b.links.length - a.links.length);
  return { ideas, links, byId };
}
export type Graph = ReturnType<typeof indexIdeas>;
export type Vertex = Graph['ideas'][number];
export function opposite(link: Link, id: string) {
  return link.left === id ? link.right : link.left;
}

export const homeCamera = { yaw: 0, pitch: 0, zoom: 1 };
export type Camera = typeof homeCamera;
export const maxVisible = 48;

// A Fibonacci sphere spreads the vertices through 3D without a running simulation.
// Keep positions stable while the reader follows a link within the same view.
export function project(visible: Vertex[], camera: Camera, width: number, height: number) {
  const { yaw, pitch, zoom } = camera;
  const count = visible.length;
  const points = visible
    .map((node, i) => {
      const y = count === 1 ? 0 : (2 * i + 1) / count - 1;
      const radius = count === 1 ? 0 : Math.sqrt(1 - y * y);
      const angle = i * 2.39996323 + yaw + 0.45;
      const x = radius * Math.cos(angle),
        z = radius * Math.sin(angle);
      const depth = z * Math.cos(pitch) + y * Math.sin(pitch);
      const scale = 3.6 / (3.6 - depth);
      const size = scale * zoom;
      return {
        node,
        depth,
        x: width * (0.5 + x * 0.39 * size),
        y: height * (0.5 + (y * Math.cos(pitch) - z * Math.sin(pitch)) * 0.38 * size),
        r: (6 + Math.min(5, node.links.length)) * size,
        opacity: 0.72 + 0.27 * depth,
      };
    })
    .sort((a, b) => a.depth - b.depth);
  const byId = new Map(points.map((p) => [p.node.id, p]));
  const lines = points.flatMap((p) =>
    p.node.links.flatMap((link) => {
      const q = byId.get(link.right);
      return q && p.node.id === link.left ? [{ p, q }] : [];
    }),
  );
  return { points, lines };
}
export function relations(t: Translate) {
  return {
    shared: t('Shared idea', 'समान विचार', 'समान विचार'),
    contrast: t('Different views', 'अलग दृष्टिकोण', 'वेगळे दृष्टिकोन'),
    complement: t('Complementary ideas', 'पूरक विचार', 'पूरक विचार'),
    application: t('In practice', 'व्यवहार में', 'प्रत्यक्ष वापर'),
  };
}

// Treat titles and notes as plain text, including when opened in a Markdown editor.
function plain(value: string) {
  return value
    .replace(/\s+/g, ' ')
    .replace(/[\\`*_{}[\]()<>#!|~]/g, '\\$&')
    .trim();
}
export function writingSummary(
  graph: Graph,
  focus: Vertex | undefined,
  t: Translate,
  locale: string,
) {
  const links = focus ? focus.links : graph.links;
  const nodes = focus
    ? [focus, ...links.map((l) => graph.byId.get(opposite(l, focus.id))!)]
    : graph.ideas;
  const numbers = new Map(nodes.map((n, i) => [n.id, i + 1]));
  const labels = relations(t);
  const lines = [
    '# afterword. — ' + t('Writing brief', 'लेखन सार', 'लेखन सारांश'),
    '',
    nodes.length +
      ' ' +
      t('ideas', 'विचार', 'विचार') +
      ' · ' +
      links.length +
      ' ' +
      t('connections', 'संबंध', 'दुवे'),
    '',
  ];
  if (links.length) {
    lines.push('## ' + t('Threads to explore', 'लेखन के सूत्र', 'लेखनाचे धागे'), '');
    for (const link of links) {
      lines.push(
        '### ' + plain(link.title),
        '',
        labels[link.relation] + ' · ' + numbers.get(link.left) + ' ↔ ' + numbers.get(link.right),
        '',
        plain(link.explanation),
        '',
      );
      if (link.question) lines.push('> ' + plain(link.question), '');
    }
  }
  lines.push('## ' + t('Sources', 'स्रोत', 'स्रोत'), '');
  for (const n of nodes) {
    const source = [
      n.source.title,
      n.source.author,
      n.chapter,
      new Date(n.createdAt).toLocaleDateString(locale),
    ]
      .filter(Boolean)
      .join(' · ');
    lines.push('### ' + numbers.get(n.id) + '. ' + plain(source), '');
    if (n.insight)
      lines.push('**' + t('AI summary', 'AI सार', 'AI सारांश') + '** — ' + plain(n.insight), '');
    lines.push(
      '**' + t('Reflection excerpt', 'विचार का अंश', 'विचाराचा अंश') + '** — ' + plain(n.excerpt),
      '',
    );
  }
  return lines.join('\n');
}

export function positions(
  visible: Vertex[],
  camera: Camera,
  width: number,
  height: number,
  focus: Vertex,
) {
  const { points, lines } = project(visible, camera, width, height);
  const related = new Set(focus.links.map((link) => opposite(link, focus.id)));
  const labels: { x: number; y: number; text: string; id: string }[] = [];
  const ordered = points.sort((a, b) => Number(a.node === focus) - Number(b.node === focus));
  const books = new Set<string>();
  for (const point of [...ordered].reverse()) {
    const n = point.node;
    if (books.has(n.book) || labels.length >= 6) continue;
    const title = Array.from(n.source.title);
    const text = title.length > 16 ? title.slice(0, 15).join('') + '…' : n.source.title;
    const x = Math.min(width - 64, Math.max(64, point.x));
    const y = point.y + (point.y > height - 40 ? -26 : 28);
    if (point.x < 0 || point.x > width || y < 10 || y > height - 5) continue;
    if (labels.some((l) => Math.abs(l.x - x) < 120 && Math.abs(l.y - y) < 20)) continue;
    if (points.some((p) => Math.abs(p.x - x) < 60 && Math.abs(p.y - y + 4) < 16)) continue;
    labels.push({ x, y, text, id: n.id });
    books.add(n.book);
  }
  return { points: ordered, lines, labels, related };
}
export const stars = Array.from({ length: 80 }, (_, i) => ({
  x: (i * 89.2) % 100,
  y: (i * i * 19.7) % 100,
  r: i % 3 === 0 ? 1.1 : 0.6,
}));
