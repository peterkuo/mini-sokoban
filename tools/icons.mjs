// Minimalist geometric crate & goal target icon for Mini Sokoban.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; }
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    const ny = (y + 0.5) / n;
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n;
      let color = 0x1c2023;
      // Outer stone wall border
      if (nx < 0.12 || nx > 0.88 || ny < 0.12 || ny > 0.88) color = 0x454e49;
      // Crate in center-left (ochre with inner dark cross)
      else if (nx > 0.22 && nx < 0.56 && ny > 0.34 && ny < 0.68) {
        color = 0xd99b26;
        if (Math.abs((nx - 0.39) - (ny - 0.51)) < 0.025 || Math.abs((nx - 0.39) + (ny - 0.51)) < 0.025) color = 0x1c2023;
      }
      // Goal dot on right (sage)
      else if (Math.hypot(nx - 0.72, ny - 0.51) < 0.09) color = 0x49a078;
      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
