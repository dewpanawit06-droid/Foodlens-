import type { Plate } from './types';

export function plateLine(p: Plate): string {
  return p.shape === 'bowl' ? `Bowl · ${p.diameterCm} cm across${p.depthCm ? `, ${p.depthCm} cm deep` : ''}` : `Flat · ${p.diameterCm} cm across`;
}
