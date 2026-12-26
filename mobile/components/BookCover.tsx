import { Image, StyleSheet, Text, View } from 'react-native';
import {
  coverPalettes,
  resolveCover,
  type BookCover as BookCoverData,
} from '../constants/covers';
import { theme } from '../constants/theme';
import { BookCoverMotion } from './Motion';

export function BookCover({
  title,
  author,
  cover,
  width = 98,
  compact = false,
  animate = false,
}: {
  title: string;
  author?: string;
  cover?: BookCoverData;
  width?: number;
  compact?: boolean;
  animate?: boolean;
}) {
  const height = Math.round(width * 1.42);
  const { color, pattern, image } = resolveCover(cover);
  const p = coverPalettes[color];
  const triggerKey = `${color}:${pattern}:${image ? 'img' : 'none'}`;
  const radius = Math.max(5, Math.round(width * 0.085));
  const spineWidth = Math.max(3, Math.round(width * 0.07));
  const showText = !compact && width >= 74 && !image;

  const content = (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.shell,
        {
          width,
          height,
          borderRadius: radius,
          borderTopLeftRadius: Math.max(2, Math.round(radius * 0.35)),
          borderBottomLeftRadius: Math.max(2, Math.round(radius * 0.35)),
          backgroundColor: p.bg,
        },
      ]}
    >
      {image ? (
        <Image source={{ uri: image }} resizeMode="cover" style={StyleSheet.absoluteFill} />
      ) : (
        <CoverPatternLayer width={width} height={height} pattern={pattern} palette={p} />
      )}

      {/* Subtle tactile book spine highlight & crease */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: spineWidth,
          backgroundColor: image ? '#0000002E' : p.spine,
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: spineWidth,
          top: 0,
          bottom: 0,
          width: 1,
          backgroundColor: image ? '#FFFFFF28' : '#FFFFFF35',
        }}
      />

      {/* Title & author overlay for illustrated/typographic covers */}
      {showText && (
        <View
          style={{
            flex: 1,
            paddingLeft: spineWidth + Math.round(width * 0.08),
            paddingRight: Math.round(width * 0.09),
            paddingTop: Math.round(width * (pattern === 'frame' ? 0.16 : 0.13)),
            paddingBottom: Math.round(width * 0.12),
            justifyContent: pattern === 'frame' || pattern === 'diamond' ? 'center' : 'flex-start',
            alignItems: pattern === 'frame' || pattern === 'diamond' ? 'center' : 'flex-start',
          }}
        >
          <Text
            numberOfLines={3}
            style={{
              fontFamily: theme.fonts.heading,
              fontSize: Math.max(10, Math.round(width * 0.145)),
              lineHeight: Math.max(12, Math.round(width * 0.168)),
              color: p.ink,
              textAlign: pattern === 'frame' || pattern === 'diamond' ? 'center' : 'left',
            }}
          >
            {title || 'Untitled book'}
          </Text>
          {!!author && (
            <Text
              numberOfLines={2}
              style={{
                fontFamily: theme.fonts.body,
                fontSize: Math.max(8, Math.round(width * 0.092)),
                lineHeight: Math.max(10, Math.round(width * 0.115)),
                color: p.sub,
                marginTop: Math.max(3, Math.round(width * 0.05)),
                textAlign: pattern === 'frame' || pattern === 'diamond' ? 'center' : 'left',
              }}
            >
              {author}
            </Text>
          )}
        </View>
      )}
    </View>
  );

  if (!animate) return content;
  return <BookCoverMotion triggerKey={triggerKey}>{content}</BookCoverMotion>;
}

function CoverPatternLayer({
  width,
  height,
  pattern,
  palette: p,
}: {
  width: number;
  height: number;
  pattern: string;
  palette: (typeof coverPalettes)[keyof typeof coverPalettes];
}) {
  if (pattern === 'arc') {
    return (
      <>
        <View
          style={{
            position: 'absolute',
            bottom: -width * 0.99,
            right: -width * 0.56,
            width: width * 1.5,
            height: width * 1.5,
            borderRadius: width,
            backgroundColor: p.accent,
          }}
        />
        <View
          style={{
            position: 'absolute',
            bottom: -width * 0.42,
            left: -width * 0.25,
            width: width * 0.72,
            height: width * 0.72,
            borderRadius: width,
            backgroundColor: p.soft,
            opacity: 0.75,
          }}
        />
      </>
    );
  }
  if (pattern === 'stripe') {
    return (
      <>
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: height * 0.22,
            height: height * 0.16,
            backgroundColor: p.accent,
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: height * 0.14,
            height: Math.max(2, height * 0.03),
            backgroundColor: p.soft,
            opacity: 0.85,
          }}
        />
      </>
    );
  }
  if (pattern === 'frame') {
    const inset = Math.max(4, Math.round(width * 0.095));
    return (
      <View
        style={{
          position: 'absolute',
          left: inset + Math.max(2, width * 0.03),
          right: inset,
          top: inset,
          bottom: inset,
          borderRadius: Math.max(2, Math.round(width * 0.03)),
          borderWidth: Math.max(1, width * 0.02),
          borderColor: p.accent,
        }}
      />
    );
  }
  if (pattern === 'diamond') {
    const size = width * 0.42;
    return (
      <>
        <View
          style={{
            position: 'absolute',
            bottom: height * 0.14,
            alignSelf: 'center',
            width: size,
            height: size,
            borderRadius: 4,
            backgroundColor: p.accent,
            opacity: 0.88,
            transform: [{ rotate: '45deg' }],
          }}
        />
        <View
          style={{
            position: 'absolute',
            bottom: height * 0.18,
            alignSelf: 'center',
            width: size * 0.56,
            height: size * 0.56,
            borderRadius: 3,
            backgroundColor: p.soft,
            transform: [{ rotate: '45deg' }],
          }}
        />
      </>
    );
  }
  if (pattern === 'waves') {
    return (
      <>
        {[0.08, 0.17, 0.26].map((offset, idx) => (
          <View
            key={offset}
            style={{
              position: 'absolute',
              left: -width * 0.18,
              right: -width * 0.18,
              bottom: height * offset - width * 0.55,
              height: width * 0.85,
              borderRadius: width * 0.65,
              backgroundColor: idx % 2 === 0 ? p.accent : p.soft,
              opacity: idx === 2 ? 0.55 : 0.88,
            }}
          />
        ))}
      </>
    );
  }
  // 'plain' clothbound minimalist with tiny top accent bookmark ribbon
  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        right: width * 0.18,
        width: Math.max(3, width * 0.08),
        height: height * 0.14,
        backgroundColor: p.accent,
        borderBottomLeftRadius: 2,
        borderBottomRightRadius: 2,
      }}
    />
  );
}

const styles = StyleSheet.create({
  shell: {
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#132F25',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 2, height: 4 },
  },
});
