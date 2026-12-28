// Terrain selects the grass, snow or volcanic row of the island atlas.
export const regions = [
  { name: 'Sky Meadows', art: 'meadow', terrain: 0 },
  { name: 'Sunset Peaks', art: 'summit', terrain: 1 },
  { name: 'Ember Ridge', art: 'ember', terrain: 2 },
  { name: 'Cherry Vale', art: 'cherry', terrain: 0 },
  { name: 'Copper Canyon', art: 'canyon', terrain: 2 },
  { name: 'Moonlit Bay', art: 'bay', terrain: 0 },
  { name: 'Crystal Deep', art: 'crystal', terrain: 1 },
  { name: 'Jade Ruins', art: 'jade', terrain: 0 },
  { name: 'Thunderhead', art: 'storm', terrain: 1 },
  { name: 'Frostfire', art: 'frostfire', terrain: 2 },
  { name: 'Clockwork Sky', art: 'clockwork', terrain: 0 },
  { name: 'Aurora Pass', art: 'aurora', terrain: 1 },
  { name: 'Ashen Caldera', art: 'caldera', terrain: 2 },
  { name: 'Starfall', art: 'starfall', terrain: 1 },
  { name: 'Solar Crown', art: 'solar', terrain: 0 },
] as const

export const levelsPerRegion = 4
export type Region =
  Extract<keyof typeof regions, `${number}`> extends `${infer N extends number}` ? N : never
