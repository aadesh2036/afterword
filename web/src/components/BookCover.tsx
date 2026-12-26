import { coverPalettes, resolveCover, type BookCoverData } from '../lib/covers';

export function BookCover({
  title,
  author,
  cover,
  width = 96,
  compact = false,
}: {
  title: string;
  author?: string;
  cover?: BookCoverData;
  width?: number;
  compact?: boolean;
}) {
  const height = Math.round(width * 1.42);
  const { color, pattern, image } = resolveCover(cover);
  const p = coverPalettes[color];
  const radius = Math.max(5, Math.round(width * 0.085));
  const spineW = Math.max(3, Math.round(width * 0.07));
  const showText = !compact && width >= 72 && !image;
  const centered = pattern === 'frame' || pattern === 'diamond';

  return (
    <div
      style={{
        width,
        height,
        backgroundColor: p.bg,
        borderRadius: `${Math.max(2, Math.round(radius * 0.35))}px ${radius}px ${radius}px ${Math.max(2, Math.round(radius * 0.35))}px`,
      }}
      className="relative shrink-0 overflow-hidden select-none transition-transform duration-300"
    >
      {image ? (
        <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <>
          {pattern === 'arc' && (
            <>
              <div
                style={{
                  bottom: -width * 0.99,
                  right: -width * 0.56,
                  width: width * 1.5,
                  height: width * 1.5,
                  backgroundColor: p.accent,
                }}
                className="absolute rounded-full"
              />
              <div
                style={{
                  bottom: -width * 0.42,
                  left: -width * 0.25,
                  width: width * 0.72,
                  height: width * 0.72,
                  backgroundColor: p.soft,
                  opacity: 0.75,
                }}
                className="absolute rounded-full"
              />
            </>
          )}
          {pattern === 'stripe' && (
            <>
              <div
                style={{ bottom: height * 0.22, height: height * 0.16, backgroundColor: p.accent }}
                className="absolute inset-x-0"
              />
              <div
                style={{ bottom: height * 0.14, height: Math.max(2, height * 0.03), backgroundColor: p.soft }}
                className="absolute inset-x-0 opacity-85"
              />
            </>
          )}
          {pattern === 'frame' && (
            <div
              style={{
                left: Math.max(5, Math.round(width * 0.11)),
                right: Math.max(4, Math.round(width * 0.09)),
                top: Math.max(4, Math.round(width * 0.09)),
                bottom: Math.max(4, Math.round(width * 0.09)),
                border: `${Math.max(1, width * 0.02)}px solid ${p.accent}`,
              }}
              className="absolute rounded-[3px]"
            />
          )}
          {pattern === 'diamond' && (
            <>
              <div
                style={{
                  bottom: height * 0.16,
                  width: width * 0.42,
                  height: width * 0.42,
                  marginLeft: -width * 0.21,
                  backgroundColor: p.accent,
                }}
                className="absolute left-1/2 rotate-45 rounded-[4px] opacity-90"
              />
              <div
                style={{
                  bottom: height * 0.21,
                  width: width * 0.24,
                  height: width * 0.24,
                  marginLeft: -width * 0.12,
                  backgroundColor: p.soft,
                }}
                className="absolute left-1/2 rotate-45 rounded-[2px]"
              />
            </>
          )}
          {pattern === 'waves' && (
            <>
              {[0.08, 0.17, 0.26].map((off, idx) => (
                <div
                  key={off}
                  style={{
                    left: -width * 0.18,
                    right: -width * 0.18,
                    bottom: height * off - width * 0.55,
                    height: width * 0.85,
                    backgroundColor: idx % 2 === 0 ? p.accent : p.soft,
                    opacity: idx === 2 ? 0.55 : 0.88,
                  }}
                  className="absolute rounded-full"
                />
              ))}
            </>
          )}
          {pattern === 'plain' && (
            <div
              style={{ right: width * 0.18, width: Math.max(3, width * 0.08), height: height * 0.14, backgroundColor: p.accent }}
              className="absolute top-0 rounded-b-[2px]"
            />
          )}
        </>
      )}

      {/* Spine crease */}
      <div
        style={{ width: spineW, backgroundColor: image ? 'rgba(0,0,0,0.22)' : p.spine }}
        className="absolute inset-y-0 left-0"
      />

      {showText && (
        <div
          style={{
            paddingLeft: spineW + Math.round(width * 0.08),
            paddingRight: Math.round(width * 0.09),
            paddingTop: Math.round(width * (pattern === 'frame' ? 0.15 : 0.13)),
            paddingBottom: Math.round(width * 0.12),
          }}
          className={`relative z-10 flex h-full flex-col ${centered ? 'items-center justify-center text-center' : 'items-start justify-start text-left'}`}
        >
          <span
            style={{
              color: p.ink,
              fontSize: Math.max(10, Math.round(width * 0.135)),
              lineHeight: 1.15,
            }}
            className="line-clamp-3 font-bold"
          >
            {title || 'Untitled'}
          </span>
          {author && (
            <span
              style={{
                color: p.sub,
                fontSize: Math.max(8, Math.round(width * 0.088)),
                lineHeight: 1.2,
              }}
              className="mt-1 line-clamp-2"
            >
              {author}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
