export type MapPoint = { latitude: number; longitude: number };

const tileSize = 256;

function project({ latitude, longitude }: MapPoint) {
  const clampedLatitude = Math.max(-85.05112878, Math.min(85.05112878, latitude));
  const radians = clampedLatitude * Math.PI / 180;
  return {
    x: (longitude + 180) / 360,
    y: (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2,
  };
}

export function fitLocatorMap(points: MapPoint[], width: number, height: number) {
  const projected = points.map(project);
  const x = projected.map((point) => point.x);
  const y = projected.map((point) => point.y);
  const left = Math.min(...x);
  const right = Math.max(...x);
  const top = Math.min(...y);
  const bottom = Math.max(...y);
  const padding = 96;
  const fitScale = Math.min(
    Math.max(1, width - padding) / (right - left),
    Math.max(1, height - padding) / (bottom - top),
  );
  const zoom = Math.max(0, Math.min(16, Math.floor(Math.log2(fitScale / tileSize))));
  const tileCount = 2 ** zoom;
  const scale = tileSize * tileCount;
  const originX = (left + right) * scale / 2 - width / 2;
  const originY = (top + bottom) * scale / 2 - height / 2;

  const tiles = [];
  for (let row = Math.max(0, Math.floor(originY / tileSize)); row < Math.min(tileCount, Math.ceil((originY + height) / tileSize)); row++) {
    for (let column = Math.floor(originX / tileSize); column < Math.ceil((originX + width) / tileSize); column++) {
      const tileX = (column % tileCount + tileCount) % tileCount;
      tiles.push({
        key: `${zoom}/${column}/${row}`,
        url: `https://tile.openstreetmap.org/${zoom}/${tileX}/${row}.png`,
        left: column * tileSize - originX,
        top: row * tileSize - originY,
      });
    }
  }

  return {
    tiles,
    pins: projected.map(({ x, y }) => ({ left: x * scale - originX, top: y * scale - originY })),
  };
}
