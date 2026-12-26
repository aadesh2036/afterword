export const coverColorIds = [
  'sage',
  'forest',
  'terracotta',
  'ochre',
  'slate',
  'plum',
  'olive',
  'ink',
] as const;

export const coverPatternIds = [
  'arc',
  'stripe',
  'frame',
  'diamond',
  'waves',
  'plain',
] as const;

export type CoverColor = (typeof coverColorIds)[number];
export type CoverPattern = (typeof coverPatternIds)[number];

export type BookCover = {
  color?: CoverColor;
  pattern?: CoverPattern;
  image?: string;
};

export type CoverPalette = {
  label: string;
  bg: string;
  accent: string;
  soft: string;
  ink: string;
  sub: string;
  spine: string;
};

export const coverPalettes: Record<CoverColor, CoverPalette> = {
  sage: {
    label: 'Sage',
    bg: '#FCF5E5',
    accent: '#90A880',
    soft: '#DCE5D1',
    ink: '#132F25',
    sub: '#536359',
    spine: '#E5DCC8',
  },
  forest: {
    label: 'Forest',
    bg: '#193C2F',
    accent: '#9BB58E',
    soft: '#275141',
    ink: '#F7F3E7',
    sub: '#C5D5BF',
    spine: '#0F271E',
  },
  terracotta: {
    label: 'Clay',
    bg: '#9C4A38',
    accent: '#E8C4A0',
    soft: '#7E392A',
    ink: '#FFF7EE',
    sub: '#F0D5C2',
    spine: '#753224',
  },
  ochre: {
    label: 'Ochre',
    bg: '#C68B3C',
    accent: '#26372F',
    soft: '#E4B574',
    ink: '#1A231E',
    sub: '#3A3420',
    spine: '#A36E2A',
  },
  slate: {
    label: 'Slate',
    bg: '#344E5C',
    accent: '#A8C4CE',
    soft: '#263A45',
    ink: '#F2F7F9',
    sub: '#C4D7DF',
    spine: '#22343E',
  },
  plum: {
    label: 'Plum',
    bg: '#4A3142',
    accent: '#D9B5C0',
    soft: '#372330',
    ink: '#FAF2F5',
    sub: '#DFCAD3',
    spine: '#321E2B',
  },
  olive: {
    label: 'Olive',
    bg: '#4E5D3E',
    accent: '#C8D0B4',
    soft: '#3C4830',
    ink: '#F5F3EA',
    sub: '#D4DAC4',
    spine: '#37422B',
  },
  ink: {
    label: 'Ink',
    bg: '#242926',
    accent: '#D4B475',
    soft: '#373E3A',
    ink: '#F5F0E3',
    sub: '#CCC3AE',
    spine: '#151816',
  },
};

export const coverPatternLabels: Record<CoverPattern, string> = {
  arc: 'Arc',
  stripe: 'Band',
  frame: 'Frame',
  diamond: 'Crest',
  waves: 'Horizon',
  plain: 'Cloth',
};

export function resolveCover(cover?: BookCover): {
  color: CoverColor;
  pattern: CoverPattern;
  image?: string;
} {
  const color = cover?.color && cover.color in coverPalettes ? cover.color : 'sage';
  const pattern =
    cover?.pattern && cover.pattern in coverPatternLabels ? cover.pattern : 'arc';
  return { color, pattern, image: cover?.image || undefined };
}
