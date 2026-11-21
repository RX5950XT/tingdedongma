// Safety net: force Taiwan Traditional Chinese with Taiwan phrasing (SPEC §3.1).
import * as OpenCC from 'opencc-js';

const convert = OpenCC.Converter({ from: 'cn', to: 'twp' });

export function toTaiwan(text: string): string {
  return convert(text);
}
