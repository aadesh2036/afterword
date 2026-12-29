import { useEffect, useMemo, useState } from 'react';
import {
  indexIdeas,
  opposite,
  maxVisible,
  relations,
  writingSummary,
  type IdeaPage,
  type SourceBook,
  type Vertex,
} from './ideas';
import type { Request, Translate } from './account';

export type BrainProps = { token: string; books: SourceBook[]; back: () => void };
export function useBrain(
  { token, books }: BrainProps,
  request: Request,
  t: Translate,
  locale: string,
) {
  const [data, setData] = useState<IdeaPage>();
  const [error, setError] = useState(false);
  const [revision, refresh] = useState(0);
  const [id, select] = useState('');
  const [query, search] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const all: IdeaPage = { nodes: [], edges: [], next: null };
      do {
        const url = '/me/ideas' + (all.next ? '?before=' + all.next : '');
        const page = await request<IdeaPage>(url, token, undefined, 'GET', controller.signal);
        if (controller.signal.aborted) return;
        all.nodes.push(...page.nodes);
        all.edges.push(...page.edges);
        all.next = page.next;
      } while (all.next);
      setData(all);
    }
    load().catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [request, token, revision]);
  const graph = useMemo(
    () => indexIdeas(data?.nodes ?? [], data?.edges ?? [], books),
    [data, books],
  );
  const term = query.trim().toLowerCase();
  const matches = useMemo(
    () =>
      term
        ? graph.ideas.filter((n) =>
            [
              n.source.title,
              n.source.author,
              n.chapter,
              n.insight,
              n.excerpt,
              ...n.links.map((l) => l.title),
            ].some((s) => s?.toLowerCase().includes(term)),
          )
        : graph.ideas,
    [graph, term],
  );
  const index = Math.max(
    0,
    matches.findIndex((n) => n.id === id),
  );
  const focus: Vertex | undefined = matches[index];
  const related = focus
    ? focus.links.map((link) => ({ link, node: graph.byId.get(opposite(link, focus.id))! }))
    : [];
  const visible =
    graph.ideas.length <= maxVisible
      ? graph.ideas
      : [
          ...new Set([
            ...(focus ? [focus] : []),
            ...related.map((r) => r.node),
            ...matches,
            ...graph.ideas,
          ]),
        ].slice(0, maxVisible);
  const labels = {
    ...relations(t),
    title: t('Digital Brain', 'विचारों का नक्शा', 'विचारांचा नकाशा'),
    back: t('Back', 'वापस', 'मागे'),
    search: t('Find a book or idea', 'किताब या विचार खोजें', 'पुस्तक किंवा विचार शोधा'),
    intro: t(
      'Drag to rotate. Select a dot to read a reflection. Lines connect ideas across books.',
      'घुमाने के लिए खींचें। विचार पढ़ने के लिए बिंदु चुनें। रेखाएँ किताबों के विचार जोड़ती हैं।',
      'फिरवण्यासाठी ओढा. विचार वाचण्यासाठी बिंदू निवडा. रेषा पुस्तकांमधील विचार जोडतात.',
    ),
    reset: t('Reset view', 'दृश्य रीसेट करें', 'दृश्य पूर्ववत करा'),
    ideas: t('Ideas', 'विचार', 'विचार'),
    links: t('Connections', 'संबंध', 'दुवे'),
    loading: t('Mapping ideas…', 'नक्शा बन रहा है…', 'नकाशा बनत आहे…'),
    retry: t('Retry loading ideas', 'विचार फिर से लोड करें', 'विचार पुन्हा लोड करा'),
    empty: t(
      'Save a reflection to start your map. Ideas from different books can connect as you write.',
      'पहला विचार सहेजें। अलग-अलग किताबों के विचारों में संबंध दिखेंगे।',
      'पहिला विचार जतन करा. निरनिराळ्या पुस्तकांमधील विचारांचे दुवे दिसतील.',
    ),
    none: t('No matching ideas', 'कोई विचार नहीं मिला', 'विचार सापडले नाहीत'),
    alone: t(
      'No cross-book connections yet.',
      'अभी दूसरी किताब से कोई संबंध नहीं है।',
      'अजून दुसऱ्या पुस्तकाशी दुवा नाही.',
    ),
    summary: t('AI summary', 'AI सार', 'AI सारांश'),
    excerpt: t('Reflection excerpt', 'विचार का अंश', 'विचाराचा अंश'),
    thread: t('Export this thread', 'यह सूत्र निर्यात करें', 'हा धागा निर्यात करा'),
    all: t('Export all ideas', 'सभी विचार निर्यात करें', 'सर्व विचार निर्यात करा'),
    previous: t('Previous idea', 'पिछला विचार', 'मागील विचार'),
    next: t('Next idea', 'अगला विचार', 'पुढील विचार'),
    subset: t(
      'Showing up to 48 ideas. Search to bring others into view.',
      '48 तक विचार दिख रहे हैं। बाकी के लिए खोजें।',
      '48 पर्यंत विचार दिसतात. इतरांसाठी शोधा.',
    ),
  };
  return {
    labels,
    loading: !data,
    error,
    retry: () => {
      setError(false);
      refresh((n) => n + 1);
    },
    graph,
    focus,
    related,
    visible,
    index,
    matches,
    query,
    find: (q: string) => {
      search(q);
      select('');
    },
    pick: (n: Vertex) => {
      if (!matches.includes(n)) search('');
      select(n.id);
    },
    step: (delta: number) => select(matches[(index + delta + matches.length) % matches.length].id),
    summary: (all: boolean) => writingSummary(graph, all ? undefined : focus, t, locale),
  };
}
