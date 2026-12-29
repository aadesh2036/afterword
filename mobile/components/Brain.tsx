import { Directory } from 'expo-file-system';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Share, Text, View } from 'react-native';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  RotateCcw,
  Share2,
} from 'lucide-react-native';
import Svg, { Circle, Ellipse, Line, Text as Label } from 'react-native-svg';
import { useAppLanguage } from '../i18n';
import { request } from '../services/journal';
import { homeCamera, positions, stars, type Camera, type Vertex } from '../shared/ideas';
import { useBrain, type BrainProps } from '../shared/useBrain';
import { Button, Field, Heading, palette as c, ui } from './JournalUI';
import { SectionRise, TactilePress } from './Motion';

const round = { padding: 11, borderRadius: 24, backgroundColor: c.mist };
function Constellation({
  brain,
  focus,
  lock,
}: {
  brain: ReturnType<typeof useBrain>;
  focus: Vertex;
  lock: (drag: boolean) => void;
}) {
  const [width, setWidth] = useState(300);
  const height = Math.min(width, 355);
  const [camera, move] = useState(homeCamera);
  const drag = useRef<{ x: number; y: number; start: Camera; dragged: boolean } | null>(null);
  const { points, lines, labels, related } = positions(brain.visible, camera, width, height, focus);
  const zoom = (step: number) =>
    move({ ...camera, zoom: Math.min(2, Math.max(0.65, camera.zoom + step)) });
  function release() {
    lock(false);
    drag.current = null;
  }
  return (
    <View
      style={{
        backgroundColor: '#153B32',
        borderRadius: 24,
        overflow: 'hidden',
        paddingBottom: 14,
      }}
    >
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ height }}
        accessible
        accessibilityLabel={brain.labels.intro}
        onStartShouldSetResponder={() => true}
        onResponderGrant={({ nativeEvent: e }) => {
          lock(true);
          drag.current = { x: e.locationX, y: e.locationY, start: camera, dragged: false };
        }}
        onResponderMove={({ nativeEvent: e }) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.locationX - d.x,
            dy = e.locationY - d.y;
          if (!d.dragged && Math.hypot(dx, dy) < 5) return;
          d.dragged = true;
          move({ ...d.start, yaw: d.start.yaw - dx * 0.012, pitch: d.start.pitch - dy * 0.012 });
        }}
        onResponderTerminationRequest={() => false}
        onResponderTerminate={release}
        onResponderRelease={() => {
          const d = drag.current;
          if (d && !d.dragged) {
            const nearest = points
              .map((p) => ({ node: p.node, distance: Math.hypot(p.x - d.x, p.y - d.y) }))
              .sort((a, b) => a.distance - b.distance)[0];
            if (nearest?.distance <= 23) brain.pick(nearest.node);
          }
          release();
        }}
      >
        <Svg width={width} height={height} pointerEvents="none">
          {stars.map(({ x, y, r }, i) => (
            <Circle
              key={i}
              cx={(x * width) / 100}
              cy={(y * height) / 100}
              r={r}
              fill="#e6f6d2"
              opacity={0.35}
            />
          ))}
          {[0, 60, 120].map((angle) => (
            <Ellipse
              key={angle}
              cx={width / 2}
              cy={height / 2}
              rx={width * 0.41}
              ry={height * 0.23}
              stroke="#cef6d5"
              strokeOpacity={0.13}
              strokeDasharray="2 6"
              fill="none"
              rotation={angle}
              originX={width / 2}
              originY={height / 2}
            />
          ))}
          {lines.map(({ p, q }) => {
            const active = p.node === focus || q.node === focus;
            return (
              <Line
                key={p.node.id + q.node.id}
                x1={p.x}
                y1={p.y}
                x2={q.x}
                y2={q.y}
                stroke={active ? '#FBE0AC' : '#A4DCC1'}
                opacity={active ? 0.9 : 0.35}
                strokeWidth={active ? 2 : 1}
              />
            );
          })}
          {points.map(({ node, x, y, r, opacity }) => {
            const active = node === focus;
            return (
              <Circle
                key={'halo' + node.id}
                cx={x}
                cy={y}
                r={r + 5}
                fill={node.source.color}
                fillOpacity={active ? 0.3 : 0.09}
                stroke={active ? '#fff' : related.has(node.id) ? node.source.color : 'none'}
                opacity={active ? 1 : opacity}
              />
            );
          })}
          {points.map(({ node, x, y, r, opacity }) => (
            <Circle
              key={node.id}
              cx={x}
              cy={y}
              r={r}
              fill={node.source.color}
              opacity={node === focus ? 1 : opacity}
            />
          ))}
          {labels.map((l) => (
            <Label key={l.id} x={l.x} y={l.y} fontSize={12} textAnchor="middle" fill="#fffefa">
              {l.text}
            </Label>
          ))}
        </Svg>
      </View>
      <View style={[ui.row, { justifyContent: 'center', gap: 7 }]}>
        <TactilePress style={round} onPress={() => zoom(-0.15)} accessibilityLabel="−">
          <Minus size={22} color={c.forest} />
        </TactilePress>
        <TactilePress style={[round, ui.row, { gap: 6 }]} onPress={() => move(homeCamera)}>
          <RotateCcw size={18} color={c.forest} />
          <Text style={ui.small}>{brain.labels.reset}</Text>
        </TactilePress>
        <TactilePress style={round} onPress={() => zoom(0.15)} accessibilityLabel="+">
          <Plus size={22} color={c.forest} />
        </TactilePress>
      </View>
    </View>
  );
}

export function Brain(props: BrainProps & { lock: (drag: boolean) => void }) {
  const { t, locale } = useAppLanguage();
  const brain = useBrain(props, request, t, locale);
  const { labels: l, graph, focus } = brain;
  async function saveFile(all: boolean) {
    try {
      const directory = await Directory.pickDirectoryAsync();
      const name = 'afterword-' + (all ? 'ideas' : 'thread') + '-' + Date.now() + '.md';
      const file = directory.createFile(name, 'text/markdown');
      await file.write(brain.summary(all));
      Alert.alert(t('Writing brief saved', 'लेखन सार सहेजा गया', 'लेखन सारांश जतन केला'), name);
    } catch (e) {
      if (e instanceof Error && /cancel/i.test(e.message)) return;
      Alert.alert(
        l.title,
        t(
          'Could not save. Choose another folder or share the text.',
          'दूसरा फ़ोल्डर चुनें या पाठ साझा करें।',
          'दुसरे फोल्डर निवडा किंवा मजकूर शेअर करा.',
        ),
      );
    }
  }
  function exportBrief(all: boolean) {
    Alert.alert(all ? l.all : l.thread, undefined, [
      { text: t('Cancel', 'रद्द करें', 'रद्द करा'), style: 'cancel' },
      { text: t('Share text', 'पाठ साझा करें', 'मजकूर शेअर करा'), onPress: () => void share(all) },
      {
        text: t('Save Markdown', 'Markdown सहेजें', 'Markdown जतन करा'),
        onPress: () => void saveFile(all),
      },
    ]);
  }
  async function share(all: boolean) {
    try {
      await Share.share({ title: l.title, message: brain.summary(all) });
    } catch {
      Alert.alert(
        l.title,
        t(
          'Could not share. Try exporting one thread.',
          'साझा नहीं हुआ। एक सूत्र निर्यात करके देखें।',
          'शेअर करता आले नाही. एक धागा निर्यात करून पहा.',
        ),
      );
    }
  }
  return (
    <>
      <View style={ui.row}>
        <TactilePress accessibilityLabel={l.back} style={round} onPress={props.back}>
          <ArrowLeft size={22} color={c.forest} />
        </TactilePress>
        <View style={{ flex: 1 }}>
          <Heading>{l.title}</Heading>
          {!brain.loading && (
            <Text style={ui.small}>
              {graph.ideas.length} {l.ideas} · {graph.links.length} {l.links}
            </Text>
          )}
        </View>
      </View>
      {brain.error ? (
        <Button title={l.retry} onPress={brain.retry} />
      ) : brain.loading ? (
        <ActivityIndicator accessibilityLabel={l.loading} color={c.forest} />
      ) : !graph.ideas.length ? (
        <Text style={ui.body}>{l.empty}</Text>
      ) : (
        <>
          <Field
            placeholder={l.search}
            value={brain.query}
            onChangeText={brain.find}
            autoCorrect={false}
          />
          {focus ? (
            <>
              <Constellation brain={brain} focus={focus} lock={props.lock} />
              <Text style={ui.small}>
                {l.intro} {brain.visible.length < graph.ideas.length && l.subset}
              </Text>
              <View style={ui.panel}>
                <View style={[ui.row, { justifyContent: 'space-between' }]}>
                  <TactilePress
                    style={round}
                    accessibilityLabel={l.previous}
                    onPress={() => brain.step(-1)}
                  >
                    <ChevronLeft size={22} color={c.forest} />
                  </TactilePress>
                  <Text style={ui.label}>
                    {brain.index + 1} / {brain.matches.length}
                  </Text>
                  <TactilePress
                    style={round}
                    accessibilityLabel={l.next}
                    onPress={() => brain.step(1)}
                  >
                    <ChevronRight size={22} color={c.forest} />
                  </TactilePress>
                </View>
                <SectionRise key={focus.id} style={{ gap: 9 }}>
                  <View style={ui.row}>
                    <View
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        backgroundColor: focus.source.color,
                      }}
                    />
                    <Text
                      accessibilityLiveRegion="polite"
                      style={[ui.title, { fontSize: 22, lineHeight: 29, flex: 1 }]}
                    >
                      {focus.source.title}
                    </Text>
                  </View>
                  <Text style={ui.small}>
                    {[
                      focus.source.author,
                      focus.chapter,
                      new Date(focus.createdAt).toLocaleDateString(locale),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  {focus.insight && (
                    <>
                      <Text style={ui.eyebrow}>{l.summary}</Text>
                      <Text style={ui.prose}>{focus.insight}</Text>
                    </>
                  )}
                  <Text style={ui.eyebrow}>{l.excerpt}</Text>
                  <Text selectable style={ui.body}>
                    {focus.excerpt}
                  </Text>
                </SectionRise>
                <Button
                  title={l.thread}
                  onPress={() => exportBrief(false)}
                  icon={<Share2 size={18} color={c.paper} />}
                />
              </View>
            </>
          ) : (
            <Text style={ui.small}>{l.none}</Text>
          )}
          <Button
            light
            title={l.all}
            onPress={() => exportBrief(true)}
            icon={<Share2 size={18} color={c.forest} />}
          />
          {focus && <Text style={[ui.title, { fontSize: 23 }]}>{l.links}</Text>}
          {focus && !brain.related.length && <Text style={ui.small}>{l.alone}</Text>}
          {brain.related.map(({ node, link }) => (
            <TactilePress key={node.id} style={ui.panel} onPress={() => brain.pick(node)}>
              <Text style={ui.eyebrow}>{l[link.relation]}</Text>
              <Text style={ui.label}>{link.title}</Text>
              <Text style={ui.body}>{link.explanation}</Text>
              {!!link.question && <Text style={[ui.body, ui.italic]}>{link.question}</Text>}
              <View style={ui.row}>
                <Text style={[ui.label, { flex: 1 }]}>{node.source.title}</Text>
                <ChevronRight color={c.forest} size={18} />
              </View>
            </TactilePress>
          ))}
        </>
      )}
    </>
  );
}
