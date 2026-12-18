/**
 * Short names for platforms, as the panel writes them in full: the cards' strip has
 * room for "SNES", and the readers know the short forms. A platform not listed
 * keeps its full name. Matched without case, spaces or punctuation.
 */
const SHORT: Record<string, string> = {
  playstation: "PS1",
  playstation1: "PS1",
  playstation2: "PS2",
  playstation3: "PS3",
  playstation4: "PS4",
  playstation5: "PS5",
  playstationportable: "PSP",
  playstationvita: "PS Vita",
  psvita: "PS Vita",
  nintendo: "NES",
  nintendoentertainmentsystem: "NES",
  famicom: "NES",
  supernintendo: "SNES",
  supernintendoentertainmentsystem: "SNES",
  superfamicom: "SNES",
  nintendo64: "N64",
  gamecube: "GameCube",
  nintendogamecube: "GameCube",
  gameboy: "GB",
  gameboycolor: "GBC",
  gameboyadvance: "GBA",
  nintendods: "DS",
  nintendo3ds: "3DS",
  nintendoswitch: "Switch",
  nintendoswitch2: "Switch 2",
  megadrive: "Mega Drive",
  segamegadrive: "Mega Drive",
  segagenesis: "Genesis",
  segasaturn: "Saturn",
  segadreamcast: "Dreamcast",
  segamastersystem: "Master System",
};

export function shortPlatform(platform: string): string {
  return SHORT[platform.toLowerCase().replace(/[^a-z0-9]/g, "")] ?? platform;
}
