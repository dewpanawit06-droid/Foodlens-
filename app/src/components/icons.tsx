import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Stroke icons used across the design canvas. */
export type IconName =
  | 'home'
  | 'calendar'
  | 'camera'
  | 'plate'
  | 'chart'
  | 'back'
  | 'chevron'
  | 'profile'
  | 'trash'
  | 'clock'
  | 'flame'
  | 'shuffle'
  | 'swap'
  | 'pin'
  | 'bag'
  | 'barcode'
  | 'image'
  | 'close'
  | 'check'
  | 'plus'
  | 'card'
  | 'share'
  | 'pot'
  | 'list';

export function Icon({ name, size = 22, color = '#0F172A', strokeWidth = 2 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const p = { fill: 'none', stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (name === 'flame')
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 2s5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3 1-6 1-8.5z" fill="#F97316" stroke="#C2410C" strokeWidth={1.5} strokeLinejoin="round" />
      </Svg>
    );
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {name === 'home' && <Path {...p} d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />}
      {name === 'calendar' && (
        <>
          <Rect {...p} x={3} y={4} width={18} height={17} rx={2} />
          <Path {...p} d="M16 2v4M8 2v4M3 10h18M12 14v4M10 16h4" />
        </>
      )}
      {name === 'camera' && (
        <>
          <Path {...p} d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" />
          <Circle {...p} cx={12} cy={13} r={3.5} />
        </>
      )}
      {name === 'plate' && (
        <>
          <Circle {...p} cx={12} cy={12} r={9} />
          <Circle {...p} cx={12} cy={12} r={5} />
        </>
      )}
      {name === 'chart' && <Path {...p} d="M3 3v18h18M7 15v3M12 10v8M17 6v12" />}
      {name === 'back' && <Path {...p} d="m15 6-6 6 6 6" />}
      {name === 'chevron' && <Path {...p} d="m9 6 6 6-6 6" />}
      {name === 'profile' && (
        <>
          <Circle {...p} cx={12} cy={8} r={4} />
          <Path {...p} d="M4 21a8 8 0 0 1 16 0" />
        </>
      )}
      {name === 'trash' && <Path {...p} d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />}
      {name === 'clock' && (
        <>
          <Circle {...p} cx={12} cy={12} r={9} />
          <Path {...p} d="M12 7v5l3 2" />
        </>
      )}
      {name === 'shuffle' && <Path {...p} d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />}
      {name === 'swap' && <Path {...p} d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />}
      {name === 'pin' && (
        <>
          <Path {...p} d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z" />
          <Circle {...p} cx={12} cy={10} r={2.5} />
        </>
      )}
      {name === 'bag' && <Path {...p} d="M6 7h12l1 14H5zM9 7a3 3 0 0 1 6 0" />}
      {name === 'barcode' && <Path {...p} d="M4 5v14M7 5v14M11 5v14M14 5v14M17 5v14M20 5v14" />}
      {name === 'image' && (
        <>
          <Rect {...p} x={3} y={4} width={18} height={16} rx={2} />
          <Circle {...p} cx={9} cy={10} r={2} />
          <Path {...p} d="m21 16-5-5-9 9" />
        </>
      )}
      {name === 'close' && <Path {...p} d="M6 6l12 12M18 6 6 18" />}
      {name === 'check' && <Path {...p} d="m5 12 5 5 9-10" />}
      {name === 'plus' && <Path {...p} d="M12 5v14M5 12h14" />}
      {name === 'card' && (
        <>
          <Rect {...p} x={3} y={6} width={18} height={12} rx={2} />
          <Path {...p} d="M3 10h18" />
        </>
      )}
      {name === 'share' && <Path {...p} d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6" />}
      {name === 'pot' && <Path {...p} d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 10h20M9 6c0-1 1-1 1-2M14 6c0-1 1-1 1-2" />}
      {name === 'list' && <Path {...p} d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />}
    </Svg>
  );
}
