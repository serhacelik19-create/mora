import Svg, { Circle, Path } from 'react-native-svg';

import type { AppTab } from './types';

type Props = { tab: AppTab; active: boolean; color: string; size?: number };

/** Mora's navigation alphabet: soft, open strokes with one living detail per destination. */
export function MoraNavIcon({ tab, active, color, size = 23 }: Props) {
  const stroke = active ? color : '#AAA3B0';
  const fill = active ? color : '#AAA3B0';
  const common = { stroke, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' as const };

  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {tab === 'home' ? <>
      <Path {...common} d="M3.5 13.2c2.1-3.5 4.3-3.5 6.4 0s4.3 3.5 6.4 0 4.2-3.5 4.2-3.5" />
      <Path {...common} d="M3.5 17.3c2.1-3.5 4.3-3.5 6.4 0s4.3 3.5 6.4 0 4.2-3.5 4.2-3.5" opacity={active ? 1 : .78} />
      <Circle cx="4.1" cy="8" r="1.45" fill={fill} opacity={active ? 1 : .72} />
    </> : null}
    {tab === 'discover' ? <>
      <Circle {...common} cx="12" cy="12" r="3.15" />
      <Path {...common} d="M12 3.5v2M20.5 12h-2M12 20.5v-2M3.5 12h2" />
      <Path {...common} d="m17.8 6.2-1.4 1.4M6.2 17.8l1.4-1.4" opacity={active ? 1 : .72} />
      {active ? <Circle cx="12" cy="12" r="1.25" fill={fill} /> : null}
    </> : null}
    {tab === 'search' ? <>
      <Circle {...common} cx="10.3" cy="10.3" r="5.4" />
      <Path {...common} d="m14.4 14.4 5.1 5.1" />
      <Circle cx="10.3" cy="10.3" r="1.25" fill={fill} opacity={active ? 1 : .55} />
    </> : null}
    {tab === 'hevra' ? <>
      <Circle {...common} cx="8.1" cy="9.1" r="3.15" />
      <Circle {...common} cx="15.9" cy="14.9" r="3.15" />
      <Path {...common} d="M10.7 11.1c1.1-.8 1.9-1.1 2.7-1.1 1.5 0 2.7.8 3.5 2.2" />
      {active ? <><Circle cx="8.1" cy="9.1" r="1.4" fill={fill} /><Circle cx="15.9" cy="14.9" r="1.4" fill={fill} /></> : null}
    </> : null}
    {tab === 'inbox' ? <>
      <Path {...common} d="M4 7.3 12 13l8-5.7" />
      <Path {...common} d="M4 7.3v9.2c0 1 .8 1.8 1.8 1.8h12.4c1 0 1.8-.8 1.8-1.8V7.3" />
      <Path {...common} d="m4.5 17.7 5.3-5" opacity={active ? 1 : .68} />
    </> : null}
    {tab === 'profile' ? <>
      <Circle {...common} cx="12" cy="8.3" r="3.3" />
      <Path {...common} d="M5.5 20c.6-3.5 3-5.3 6.5-5.3s5.9 1.8 6.5 5.3" />
      {active ? <Path d="M9.4 8.3c.5-1.1 1.3-1.7 2.6-1.7s2.1.6 2.6 1.7" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" /> : null}
    </> : null}
  </Svg>;
}
