import { buildColumn } from './column.js';
import { buildExchanger } from './exchanger.js';
import { buildPump } from './pump.js';
import { buildCompressor } from './compressor.js';
import { buildReactor } from './reactor.js';
import { buildSeparator } from './separator.js';
import { buildTank } from './tank.js';

export const BUILDERS = {
  column: buildColumn,
  exchanger: buildExchanger,
  pump: buildPump,
  compressor: buildCompressor,
  reactor: buildReactor,
  separator: buildSeparator,
  tank: buildTank
};

// Plot plan: where each unit stands (x east, z south, metres) and its yaw.
export const LAYOUT = {
  column:     { x: -34, z: -20, ry: 0 },
  exchanger:  { x: -14, z: 14,  ry: 0 },
  reactor:    { x: 6,   z: 16,  ry: 0 },
  separator:  { x: 28,  z: 15,  ry: 0 },
  pump:       { x: -20, z: -10, ry: 0 },
  compressor: { x: 12,  z: -16, ry: 0 },
  tank:       { x: -100, z: 14, ry: 0 }
};
