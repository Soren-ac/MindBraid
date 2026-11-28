import {
  createDefaultMindMapPaletteSpec,
  hostColor,
  isSafeHostColorToken,
  isSafeLiteralColor,
  literalColor,
  type MindMapPaletteSpec,
  type MindMapThemeColor,
} from "./presentation";

export const PENCIL_SKETCH_PALETTE_ID = "pencil-sketch";
/** Retired palette IDs that stay reserved for persisted-data migration. */
export const LEGACY_MIND_MAP_PALETTE_IDS: readonly string[] = Object.freeze([
  "cloud",
]);
export const COLORFUL_PALETTE_ID = "colorful";
export const MORANDI_MINT_PALETTE_ID = "morandi-mint";
export const RETRO_AUTUMN_PALETTE_ID = "retro-autumn";
export const COASTAL_INK_PALETTE_ID = "coastal-ink";
export const DEEP_LAGOON_PALETTE_ID = "deep-lagoon";
export const CORAL_TIDE_PALETTE_ID = "coral-tide";
export const NORDIC_FJORD_PALETTE_ID = "nordic-fjord";
export const KYOTO_PAPER_PALETTE_ID = "kyoto-paper";
export const MIDNIGHT_INDIGO_PALETTE_ID = "midnight-indigo";
export const SONG_CELADON_PALETTE_ID = "song-celadon";
export const SWISS_MONO_PALETTE_ID = "swiss-mono";
export const LINEAR_DUSK_PALETTE_ID = "linear-dusk";
export const STUDIO_PASTEL_PALETTE_ID = "studio-pastel";
export const DEFAULT_MIND_MAP_PALETTE_ID = COLORFUL_PALETTE_ID;

/**
 * User-facing palette names intentionally describe color character rather
 * than repeating the names of the independently selectable visual Styles.
 * The stable IDs above retain compatibility with existing persisted data.
 */
export const GRAPHITE_PALETTE_LABEL = "Graphite";
export const SPECTRUM_PALETTE_LABEL = "Spectrum";
export const MORANDI_MINT_PALETTE_LABEL = "Morandi Mint";
export const RETRO_AUTUMN_PALETTE_LABEL = "Retro Autumn";
export const COASTAL_INK_PALETTE_LABEL = "Coastal Ink";
export const DEEP_LAGOON_PALETTE_LABEL = "Deep Lagoon";
export const CORAL_TIDE_PALETTE_LABEL = "Coral Tide";
export const NORDIC_FJORD_PALETTE_LABEL = "Nordic Fjord";
export const KYOTO_PAPER_PALETTE_LABEL = "Kyoto Paper";
export const MIDNIGHT_INDIGO_PALETTE_LABEL = "Midnight Indigo";
export const SONG_CELADON_PALETTE_LABEL = "Song Celadon";
export const SWISS_MONO_PALETTE_LABEL = "Swiss Mono";
export const LINEAR_DUSK_PALETTE_LABEL = "Linear Dusk";
export const STUDIO_PASTEL_PALETTE_LABEL = "Studio Pastel";

export interface MindMapPaletteRegistry {
  list(): readonly MindMapPaletteSpec[];
  has(paletteId: string): boolean;
  resolve(paletteId: string): MindMapPaletteSpec;
  resolveOrDefault(
    paletteId: string | null | undefined,
  ): MindMapPaletteSpec;
}

export function createPencilSketchPaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: PENCIL_SKETCH_PALETTE_ID,
    label: GRAPHITE_PALETTE_LABEL,
    revision: "pencil-sketch-palette-v1",
    colors: {
      canvas: hostColor("background-primary"),
      surface: hostColor("background-primary"),
      surfaceEmphasis: hostColor("background-secondary"),
      surfaceHover: hostColor("background-modifier-hover"),
      text: hostColor("text-normal"),
      textOnAccent: hostColor("text-normal"),
      textMuted: hostColor("text-muted"),
      border: hostColor("text-faint"),
      borderHover: hostColor("text-muted"),
      accent: hostColor("text-muted"),
      edge: hostColor("text-faint"),
      selection: hostColor("background-modifier-border-focus"),
      branchPalette: [
        hostColor("color-blue"),
        hostColor("color-green"),
        hostColor("color-orange"),
        hostColor("color-red"),
        hostColor("color-purple"),
        hostColor("color-cyan"),
      ],
    },
    roles: {
      root: {
        fill: hostColor("background-secondary"),
        stroke: hostColor("text-muted"),
        textColor: hostColor("text-normal"),
      },
    },
    lightColors: {
      border: hostColor("text-muted"),
      borderHover: hostColor("text-normal"),
      accent: hostColor("interactive-accent"),
      edge: hostColor("text-muted"),
    },
  });
}

export function createColorfulPaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: COLORFUL_PALETTE_ID,
    label: SPECTRUM_PALETTE_LABEL,
    revision: "colorful-palette-v1",
    colors: {
      canvas: hostColor("background-primary"),
      surface: hostColor("background-primary"),
      surfaceEmphasis: hostColor("background-secondary"),
      surfaceHover: hostColor("background-modifier-hover"),
      text: hostColor("text-normal"),
      textOnAccent: hostColor("text-on-accent"),
      textMuted: hostColor("text-muted"),
      border: hostColor("background-modifier-border"),
      borderHover: hostColor("text-muted"),
      accent: hostColor("interactive-accent"),
      edge: hostColor("text-faint"),
      selection: hostColor("background-modifier-border-focus"),
      branchPalette: [
        hostColor("color-red"),
        hostColor("color-orange"),
        hostColor("color-green"),
        hostColor("color-cyan"),
        hostColor("color-purple"),
        hostColor("color-blue"),
        hostColor("color-pink"),
        hostColor("color-yellow"),
      ],
    },
    roles: {
      root: {
        textColor: hostColor("text-normal"),
      },
      mainTopic: {
        textColor: hostColor("text-on-accent"),
      },
    },
    lightColors: {
      canvas: literalColor("#ffffff"),
      surface: literalColor("#ffffff"),
      surfaceEmphasis: literalColor("#F4F6FA"),
      surfaceHover: literalColor("#EDF2F7"),
      edge: hostColor("text-muted"),
    },
  });
}

/**
 * Serene botanical sage paired with dusty editorial accents. Both dark and
 * light variants enforce >= 4.5:1 text contrast and >= 3:1 connector contrast.
 */
export function createMorandiMintPaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: MORANDI_MINT_PALETTE_ID,
    label: MORANDI_MINT_PALETTE_LABEL,
    revision: "morandi-mint-palette-v2",
    colors: {
      canvas: literalColor("#121716"),
      surface: literalColor("#1A2220"),
      surfaceEmphasis: literalColor("#7BC4AE"),
      surfaceHover: literalColor("#222D2A"),
      text: literalColor("#EAF2EF"),
      textOnAccent: literalColor("#0E1C18"),
      textMuted: literalColor("#9AB0A8"),
      border: literalColor("#2E3D39"),
      borderHover: literalColor("#54726A"),
      accent: literalColor("#7BC4AE"),
      edge: literalColor("#6D968A"),
      selection: literalColor("#9AD9C5"),
      branchPalette: literalPaletteColors([
        "#7BC4AE",
        "#8EB8E0",
        "#DF9EB0",
        "#E2BC82",
        "#B8A6DE",
        "#7CC8CF",
        "#E3A38B",
        "#9DCB96",
      ]),
    },
    roles: {
      root: {
        fill: literalColor("#7BC4AE"),
        stroke: literalColor("#A7E0CE"),
        textColor: literalColor("#0E1C18"),
      },
    },
    lightColors: {
      canvas: literalColor("#F7FAF9"),
      surface: literalColor("#FFFFFF"),
      surfaceEmphasis: literalColor("#2E6F5E"),
      surfaceHover: literalColor("#ECF3F0"),
      text: literalColor("#1B2E29"),
      textOnAccent: literalColor("#FFFFFF"),
      textMuted: literalColor("#556E66"),
      border: literalColor("#D5E2DD"),
      borderHover: literalColor("#8DB0A3"),
      accent: literalColor("#2E6F5E"),
      edge: literalColor("#698E82"),
      selection: literalColor("#2E6F5E"),
      branchPalette: literalPaletteColors([
        "#357363",
        "#426A94",
        "#9E4F69",
        "#94642C",
        "#6A589C",
        "#2D747E",
        "#A65749",
        "#4B7847",
      ]),
    },
    lightRoles: {
      root: {
        fill: literalColor("#2E6F5E"),
        stroke: literalColor("#235749"),
        textColor: literalColor("#FFFFFF"),
      },
    },
  });
}

/**
 * Warm Kyoto maple, terracotta, olive, amber, and espresso tones with crisp
 * contrast-verified dark and light editions.
 */
export function createRetroAutumnPaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: RETRO_AUTUMN_PALETTE_ID,
    label: RETRO_AUTUMN_PALETTE_LABEL,
    revision: "retro-autumn-palette-v2",
    colors: {
      canvas: literalColor("#181311"),
      surface: literalColor("#221B18"),
      surfaceEmphasis: literalColor("#E68A62"),
      surfaceHover: literalColor("#2E2521"),
      text: literalColor("#F6EDE6"),
      textOnAccent: literalColor("#1F130E"),
      textMuted: literalColor("#BCA79A"),
      border: literalColor("#44362F"),
      borderHover: literalColor("#755C50"),
      accent: literalColor("#E68A62"),
      edge: literalColor("#A8846D"),
      selection: literalColor("#F2AD88"),
      branchPalette: literalPaletteColors([
        "#E68A62",
        "#DFB362",
        "#8EC48F",
        "#DE8895",
        "#89B4D4",
        "#C29AD4",
        "#E09A7B",
        "#B0C478",
      ]),
    },
    roles: {
      root: {
        fill: literalColor("#E68A62"),
        stroke: literalColor("#F5B090"),
        textColor: literalColor("#1F130E"),
      },
    },
    lightColors: {
      canvas: literalColor("#FCF9F4"),
      surface: literalColor("#FFFFFF"),
      surfaceEmphasis: literalColor("#B8492A"),
      surfaceHover: literalColor("#F5EDE2"),
      text: literalColor("#2C2019"),
      textOnAccent: literalColor("#FFFFFF"),
      textMuted: literalColor("#715E52"),
      border: literalColor("#E6DACB"),
      borderHover: literalColor("#C2A68C"),
      accent: literalColor("#B8492A"),
      edge: literalColor("#9B7B60"),
      selection: literalColor("#B8492A"),
      branchPalette: literalPaletteColors([
        "#B8492A",
        "#96631E",
        "#3F7350",
        "#9E455B",
        "#3B658C",
        "#784F8F",
        "#A65536",
        "#587038",
      ]),
    },
    lightRoles: {
      root: {
        fill: literalColor("#B8492A"),
        stroke: literalColor("#96391F"),
        textColor: literalColor("#FFFFFF"),
      },
    },
  });
}

/**
 * Crisp Nordic ocean azure, cobalt, and sea-glass tones across light and dark.
 */
export function createCoastalInkPaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: COASTAL_INK_PALETTE_ID,
    label: COASTAL_INK_PALETTE_LABEL,
    revision: "coastal-ink-palette-v2",
    colors: {
      canvas: literalColor("#0E1520"),
      surface: literalColor("#162030"),
      surfaceEmphasis: literalColor("#5CC8F0"),
      surfaceHover: literalColor("#1F2E44"),
      text: literalColor("#EDF4FB"),
      textOnAccent: literalColor("#0A1B29"),
      textMuted: literalColor("#92A8C2"),
      border: literalColor("#2A3E57"),
      borderHover: literalColor("#4D6D94"),
      accent: literalColor("#5CC8F0"),
      edge: literalColor("#628BB2"),
      selection: literalColor("#84D8F8"),
      branchPalette: literalPaletteColors([
        "#5CC8F0",
        "#7BA8F5",
        "#67D1BF",
        "#B69CF7",
        "#F0B16E",
        "#ED8CB2",
        "#7FD49D",
        "#7BC2D9",
      ]),
    },
    roles: {
      root: {
        fill: literalColor("#5CC8F0"),
        stroke: literalColor("#95DDF7"),
        textColor: literalColor("#0A1B29"),
      },
    },
    lightColors: {
      canvas: literalColor("#F6FAFE"),
      surface: literalColor("#FFFFFF"),
      surfaceEmphasis: literalColor("#1D569E"),
      surfaceHover: literalColor("#EAF3FC"),
      text: literalColor("#0F223A"),
      textOnAccent: literalColor("#FFFFFF"),
      textMuted: literalColor("#4E6680"),
      border: literalColor("#D3E1F0"),
      borderHover: literalColor("#86ABD1"),
      accent: literalColor("#1D569E"),
      edge: literalColor("#5B80A8"),
      selection: literalColor("#1D569E"),
      branchPalette: literalPaletteColors([
        "#1D569E",
        "#126F87",
        "#14756B",
        "#6247AA",
        "#A8591E",
        "#AD3E6E",
        "#2B784D",
        "#2A689C",
      ]),
    },
    lightRoles: {
      root: {
        fill: literalColor("#1D569E"),
        stroke: literalColor("#15417A"),
        textColor: literalColor("#FFFFFF"),
      },
    },
  });
}

/**
 * Deep teal-obsidian canvas paired with bioluminescent aquamarine and violet.
 */
export function createDeepLagoonPaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: DEEP_LAGOON_PALETTE_ID,
    label: DEEP_LAGOON_PALETTE_LABEL,
    revision: "deep-lagoon-palette-v2",
    colors: {
      canvas: literalColor("#0F1622"),
      surface: literalColor("#162133"),
      surfaceEmphasis: literalColor("#5EDBCE"),
      surfaceHover: literalColor("#1F2E46"),
      text: literalColor("#EBF6F8"),
      textOnAccent: literalColor("#0B2224"),
      textMuted: literalColor("#92ACB8"),
      border: literalColor("#2A3F54"),
      borderHover: literalColor("#4D738E"),
      accent: literalColor("#5EDBCE"),
      edge: literalColor("#5F98A3"),
      selection: literalColor("#88EBE0"),
      branchPalette: literalPaletteColors([
        "#5EDBCE",
        "#84A9F5",
        "#BA9AF2",
        "#69C9E8",
        "#EB96B8",
        "#EAB971",
        "#78D6A4",
        "#A4A0F2",
      ]),
    },
    roles: {
      root: {
        fill: literalColor("#5EDBCE"),
        stroke: literalColor("#98F0E6"),
        textColor: literalColor("#0B2224"),
      },
    },
    lightColors: {
      canvas: literalColor("#F5FBFB"),
      surface: literalColor("#FFFFFF"),
      surfaceEmphasis: literalColor("#0F6B72"),
      surfaceHover: literalColor("#E7F4F5"),
      text: literalColor("#102833"),
      textOnAccent: literalColor("#FFFFFF"),
      textMuted: literalColor("#4C6A75"),
      border: literalColor("#CCE2E5"),
      borderHover: literalColor("#76ACB3"),
      accent: literalColor("#0F6B72"),
      edge: literalColor("#528991"),
      selection: literalColor("#0F6B72"),
      branchPalette: literalPaletteColors([
        "#0F6B72",
        "#2F58A3",
        "#6B47A6",
        "#166894",
        "#A83E6B",
        "#9C5C1D",
        "#1E7858",
        "#4F4EA8",
      ]),
    },
    lightRoles: {
      root: {
        fill: literalColor("#0F6B72"),
        stroke: literalColor("#0A5258"),
        textColor: literalColor("#FFFFFF"),
      },
    },
  });
}

/**
 * Warm coral, rosewood, sea-glass, and sunset gold across light and dark.
 */
export function createCoralTidePaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: CORAL_TIDE_PALETTE_ID,
    label: CORAL_TIDE_PALETTE_LABEL,
    revision: "coral-tide-palette-v2",
    colors: {
      canvas: literalColor("#191319"),
      surface: literalColor("#241C25"),
      surfaceEmphasis: literalColor("#F48D86"),
      surfaceHover: literalColor("#312633"),
      text: literalColor("#FAF1F3"),
      textOnAccent: literalColor("#241115"),
      textMuted: literalColor("#C2AAB4"),
      border: literalColor("#463748"),
      borderHover: literalColor("#785D7C"),
      accent: literalColor("#F48D86"),
      edge: literalColor("#A67C8D"),
      selection: literalColor("#F9B0A8"),
      branchPalette: literalPaletteColors([
        "#F48D86",
        "#76CEBE",
        "#7EB3E8",
        "#CE9CE6",
        "#EEBE6F",
        "#EC93B0",
        "#8AC9A0",
        "#9EA4EC",
      ]),
    },
    roles: {
      root: {
        fill: literalColor("#F48D86"),
        stroke: literalColor("#FABBB5"),
        textColor: literalColor("#241115"),
      },
    },
    lightColors: {
      canvas: literalColor("#FFF9F7"),
      surface: literalColor("#FFFFFF"),
      surfaceEmphasis: literalColor("#C2414E"),
      surfaceHover: literalColor("#FCEEEB"),
      text: literalColor("#2C1D22"),
      textOnAccent: literalColor("#FFFFFF"),
      textMuted: literalColor("#745B64"),
      border: literalColor("#F0DCD6"),
      borderHover: literalColor("#D9A49A"),
      accent: literalColor("#C2414E"),
      edge: literalColor("#AD7C83"),
      selection: literalColor("#C2414E"),
      branchPalette: literalPaletteColors([
        "#C2414E",
        "#1B6F6C",
        "#2A5E96",
        "#7A4694",
        "#A65A1E",
        "#2D7554",
        "#AE4270",
        "#4A589E",
      ]),
    },
    lightRoles: {
      root: {
        fill: literalColor("#C2414E"),
        stroke: literalColor("#9E313D"),
        textColor: literalColor("#FFFFFF"),
      },
    },
  });
}

/**
 * Clean Scandinavian slate paired with glacial blue, pine, and soft birch tones.
 */
export function createNordicFjordPaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: NORDIC_FJORD_PALETTE_ID,
    label: NORDIC_FJORD_PALETTE_LABEL,
    revision: "nordic-fjord-palette-v1",
    colors: {
      canvas: literalColor("#13171E"),
      surface: literalColor("#1B212B"),
      surfaceEmphasis: literalColor("#84B6DF"),
      surfaceHover: literalColor("#242D3B"),
      text: literalColor("#ECEFF4"),
      textOnAccent: literalColor("#101B26"),
      textMuted: literalColor("#98A4B8"),
      border: literalColor("#303A4B"),
      borderHover: literalColor("#52637F"),
      accent: literalColor("#84B6DF"),
      edge: literalColor("#7187A3"),
      selection: literalColor("#A3CCE8"),
      branchPalette: literalPaletteColors([
        "#84B6DF",
        "#7DC7C2",
        "#B3A1DE",
        "#E39BA3",
        "#DFC080",
        "#89C79F",
        "#94B0E3",
        "#CC9EC8",
      ]),
    },
    roles: {
      root: {
        fill: literalColor("#84B6DF"),
        stroke: literalColor("#B2D4EE"),
        textColor: literalColor("#101B26"),
      },
    },
    lightColors: {
      canvas: literalColor("#F6F8FB"),
      surface: literalColor("#FFFFFF"),
      surfaceEmphasis: literalColor("#2E547A"),
      surfaceHover: literalColor("#EAEFF6"),
      text: literalColor("#1B2636"),
      textOnAccent: literalColor("#FFFFFF"),
      textMuted: literalColor("#55647A"),
      border: literalColor("#D7DFEB"),
      borderHover: literalColor("#92A6C2"),
      accent: literalColor("#2E547A"),
      edge: literalColor("#6B829E"),
      selection: literalColor("#2E547A"),
      branchPalette: literalPaletteColors([
        "#2E547A",
        "#2A6F72",
        "#624E96",
        "#A34A59",
        "#946224",
        "#367355",
        "#3E5D94",
        "#854C82",
      ]),
    },
    lightRoles: {
      root: {
        fill: literalColor("#2E547A"),
        stroke: literalColor("#213E5C"),
        textColor: literalColor("#FFFFFF"),
      },
    },
  });
}

/**
 * Warm washi paper, matcha moss, persimmon, indigo dye, and cedar neutrals.
 */
export function createKyotoPaperPaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: KYOTO_PAPER_PALETTE_ID,
    label: KYOTO_PAPER_PALETTE_LABEL,
    revision: "kyoto-paper-palette-v1",
    colors: {
      canvas: literalColor("#171714"),
      surface: literalColor("#21211D"),
      surfaceEmphasis: literalColor("#9EC28B"),
      surfaceHover: literalColor("#2C2C26"),
      text: literalColor("#F2EFE9"),
      textOnAccent: literalColor("#151F12"),
      textMuted: literalColor("#A9A69B"),
      border: literalColor("#3C3B34"),
      borderHover: literalColor("#666457"),
      accent: literalColor("#9EC28B"),
      edge: literalColor("#8A8C78"),
      selection: literalColor("#BAD9A9"),
      branchPalette: literalPaletteColors([
        "#9EC28B",
        "#E0977B",
        "#85B1CE",
        "#DFBE74",
        "#C29EC4",
        "#7BC2B5",
        "#DA998E",
        "#B8C480",
      ]),
    },
    roles: {
      root: {
        fill: literalColor("#9EC28B"),
        stroke: literalColor("#C0DDB0"),
        textColor: literalColor("#151F12"),
      },
    },
    lightColors: {
      canvas: literalColor("#FAF8F2"),
      surface: literalColor("#FFFFFF"),
      surfaceEmphasis: literalColor("#3D633E"),
      surfaceHover: literalColor("#F1EDE2"),
      text: literalColor("#232620"),
      textOnAccent: literalColor("#FFFFFF"),
      textMuted: literalColor("#64685E"),
      border: literalColor("#E2DED0"),
      borderHover: literalColor("#B2AD99"),
      accent: literalColor("#3D633E"),
      edge: literalColor("#848775"),
      selection: literalColor("#3D633E"),
      branchPalette: literalPaletteColors([
        "#3D633E",
        "#AD4F39",
        "#346082",
        "#91661E",
        "#774D82",
        "#297068",
        "#A35252",
        "#596E35",
      ]),
    },
    lightRoles: {
      root: {
        fill: literalColor("#3D633E"),
        stroke: literalColor("#2D4B2E"),
        textColor: literalColor("#FFFFFF"),
      },
    },
  });
}

/**
 * Crisp modern indigo, electric cyan, violet, and rose accents.
 */
export function createMidnightIndigoPaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: MIDNIGHT_INDIGO_PALETTE_ID,
    label: MIDNIGHT_INDIGO_PALETTE_LABEL,
    revision: "midnight-indigo-palette-v1",
    colors: {
      canvas: literalColor("#0D0F19"),
      surface: literalColor("#151829"),
      surfaceEmphasis: literalColor("#94A0FF"),
      surfaceHover: literalColor("#1F233D"),
      text: literalColor("#F1F3FC"),
      textOnAccent: literalColor("#0E1029"),
      textMuted: literalColor("#97A0C4"),
      border: literalColor("#2A2F52"),
      borderHover: literalColor("#4C558F"),
      accent: literalColor("#94A0FF"),
      edge: literalColor("#6B74B0"),
      selection: literalColor("#B4BDFF"),
      branchPalette: literalPaletteColors([
        "#94A0FF",
        "#5DD4EE",
        "#C799FF",
        "#F78CBA",
        "#67DBA9",
        "#F5B86E",
        "#7CB8FF",
        "#DF96F5",
      ]),
    },
    roles: {
      root: {
        fill: literalColor("#94A0FF"),
        stroke: literalColor("#BFC6FF"),
        textColor: literalColor("#0E1029"),
      },
    },
    lightColors: {
      canvas: literalColor("#F7F8FE"),
      surface: literalColor("#FFFFFF"),
      surfaceEmphasis: literalColor("#4338CA"),
      surfaceHover: literalColor("#ECEFFE"),
      text: literalColor("#171A33"),
      textOnAccent: literalColor("#FFFFFF"),
      textMuted: literalColor("#565E80"),
      border: literalColor("#D9DFF5"),
      borderHover: literalColor("#97A1DB"),
      accent: literalColor("#4338CA"),
      edge: literalColor("#6D75B0"),
      selection: literalColor("#4338CA"),
      branchPalette: literalPaletteColors([
        "#4338CA",
        "#0E7490",
        "#6D28D9",
        "#BE185D",
        "#047857",
        "#B45309",
        "#1D4ED8",
        "#7E22CE",
      ]),
    },
    lightRoles: {
      root: {
        fill: literalColor("#4338CA"),
        stroke: literalColor("#3730A3"),
        textColor: literalColor("#FFFFFF"),
      },
    },
  });
}

/**
 * Song dynasty Ru-ware celadon, cinnabar seal, and warm parchment tones crafted
 * for literary and long-form reading maps.
 */
export function createSongCeladonPaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: SONG_CELADON_PALETTE_ID,
    label: SONG_CELADON_PALETTE_LABEL,
    revision: "song-celadon-palette-v1",
    colors: {
      canvas: literalColor("#121616"),
      surface: literalColor("#1A2020"),
      surfaceEmphasis: literalColor("#7EB8B2"),
      surfaceHover: literalColor("#232B2B"),
      text: literalColor("#EFECE4"),
      textOnAccent: literalColor("#0F1A19"),
      textMuted: literalColor("#A0ACA8"),
      border: literalColor("#313E3D"),
      borderHover: literalColor("#556D6B"),
      accent: literalColor("#7EB8B2"),
      edge: literalColor("#6E918D"),
      selection: literalColor("#9AD2CC"),
      branchPalette: literalPaletteColors([
        "#7EB8B2",
        "#D98A7C",
        "#CBB37A",
        "#88A9C9",
        "#B49AC7",
        "#8AB88F",
        "#D49B7A",
        "#92B9C4",
      ]),
    },
    roles: {
      root: {
        fill: literalColor("#7EB8B2"),
        stroke: literalColor("#A8DCD6"),
        textColor: literalColor("#0F1A19"),
      },
    },
    lightColors: {
      canvas: literalColor("#FAF7F0"),
      surface: literalColor("#FFFFFF"),
      surfaceEmphasis: literalColor("#2F6663"),
      surfaceHover: literalColor("#EFEAE0"),
      text: literalColor("#232524"),
      textOnAccent: literalColor("#FFFFFF"),
      textMuted: literalColor("#636764"),
      border: literalColor("#E0DACE"),
      borderHover: literalColor("#B5AE9E"),
      accent: literalColor("#2F6663"),
      edge: literalColor("#7A857F"),
      selection: literalColor("#2F6663"),
      branchPalette: literalPaletteColors([
        "#2F6663",
        "#9E3E36",
        "#8A6522",
        "#355C80",
        "#6B4E7D",
        "#3B6B4D",
        "#995333",
        "#2E6375",
      ]),
    },
    lightRoles: {
      root: {
        fill: literalColor("#2F6663"),
        stroke: literalColor("#224D4A"),
        textColor: literalColor("#FFFFFF"),
      },
    },
  });
}

/**
 * Swiss International Typographic monochrome slate with a single vermilion
 * editorial highlight.
 */
export function createSwissMonoPaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: SWISS_MONO_PALETTE_ID,
    label: SWISS_MONO_PALETTE_LABEL,
    revision: "swiss-mono-palette-v1",
    colors: {
      canvas: literalColor("#111214"),
      surface: literalColor("#191B1F"),
      surfaceEmphasis: literalColor("#E4E6EB"),
      surfaceHover: literalColor("#23262C"),
      text: literalColor("#F2F3F5"),
      textOnAccent: literalColor("#111214"),
      textMuted: literalColor("#9A9FA8"),
      border: literalColor("#31353D"),
      borderHover: literalColor("#59606E"),
      accent: literalColor("#E4E6EB"),
      edge: literalColor("#747B88"),
      selection: literalColor("#EE7463"),
      branchPalette: literalPaletteColors([
        "#EE7463",
        "#D4D8E0",
        "#9EA8B8",
        "#B8C4D4",
        "#C9B8A6",
        "#A7B5B0",
        "#B5ADC4",
        "#C4C9D2",
      ]),
    },
    roles: {
      root: {
        fill: literalColor("#E4E6EB"),
        stroke: literalColor("#FFFFFF"),
        textColor: literalColor("#111214"),
      },
    },
    lightColors: {
      canvas: literalColor("#FAFAFA"),
      surface: literalColor("#FFFFFF"),
      surfaceEmphasis: literalColor("#18181B"),
      surfaceHover: literalColor("#F0F1F3"),
      text: literalColor("#18181B"),
      textOnAccent: literalColor("#FFFFFF"),
      textMuted: literalColor("#5C606B"),
      border: literalColor("#DCDFE4"),
      borderHover: literalColor("#9FA5B0"),
      accent: literalColor("#18181B"),
      edge: literalColor("#767C87"),
      selection: literalColor("#B93829"),
      branchPalette: literalPaletteColors([
        "#B93829",
        "#27272A",
        "#475569",
        "#3F4E5C",
        "#66584B",
        "#3D544E",
        "#524963",
        "#52525B",
      ]),
    },
    lightRoles: {
      root: {
        fill: literalColor("#18181B"),
        stroke: literalColor("#09090B"),
        textColor: literalColor("#FFFFFF"),
      },
    },
  });
}

/**
 * High-precision dark charcoal & cool off-white tool surfaces paired with
 * crisp electric indigo, mint, amber, and sky highlights.
 */
export function createLinearDuskPaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: LINEAR_DUSK_PALETTE_ID,
    label: LINEAR_DUSK_PALETTE_LABEL,
    revision: "linear-dusk-palette-v1",
    colors: {
      canvas: literalColor("#0E1014"),
      surface: literalColor("#161920"),
      surfaceEmphasis: literalColor("#8E99FF"),
      surfaceHover: literalColor("#1F242E"),
      text: literalColor("#F0F2F7"),
      textOnAccent: literalColor("#0D1024"),
      textMuted: literalColor("#929AA9"),
      border: literalColor("#2B303C"),
      borderHover: literalColor("#4E566B"),
      accent: literalColor("#8E99FF"),
      edge: literalColor("#68718A"),
      selection: literalColor("#B2BAFF"),
      branchPalette: literalPaletteColors([
        "#8E99FF",
        "#5CC8A4",
        "#68B5F7",
        "#E8B15E",
        "#F083A8",
        "#5ECBD6",
        "#B694F7",
        "#8FD175",
      ]),
    },
    roles: {
      root: {
        fill: literalColor("#8E99FF"),
        stroke: literalColor("#BAC1FF"),
        textColor: literalColor("#0D1024"),
      },
    },
    lightColors: {
      canvas: literalColor("#F8F9FB"),
      surface: literalColor("#FFFFFF"),
      surfaceEmphasis: literalColor("#4E46E5"),
      surfaceHover: literalColor("#EEF0F5"),
      text: literalColor("#131620"),
      textOnAccent: literalColor("#FFFFFF"),
      textMuted: literalColor("#596073"),
      border: literalColor("#DCE0E8"),
      borderHover: literalColor("#9EA6B8"),
      accent: literalColor("#4E46E5"),
      edge: literalColor("#747D94"),
      selection: literalColor("#4E46E5"),
      branchPalette: literalPaletteColors([
        "#4E46E5",
        "#137356",
        "#1D63B8",
        "#9E5C0A",
        "#B82E64",
        "#0E6F82",
        "#6E3EC2",
        "#2D7530",
      ]),
    },
    lightRoles: {
      root: {
        fill: literalColor("#4E46E5"),
        stroke: literalColor("#3D36B8"),
        textColor: literalColor("#FFFFFF"),
      },
    },
  });
}

/**
 * Friendly whiteboard marker hues on warm ivory studio boards and cozy plum
 * dark boards.
 */
export function createStudioPastelPaletteSpec(): MindMapPaletteSpec {
  return createDefaultMindMapPaletteSpec({
    id: STUDIO_PASTEL_PALETTE_ID,
    label: STUDIO_PASTEL_PALETTE_LABEL,
    revision: "studio-pastel-palette-v1",
    colors: {
      canvas: literalColor("#161519"),
      surface: literalColor("#201E24"),
      surfaceEmphasis: literalColor("#F0A35E"),
      surfaceHover: literalColor("#2B2831"),
      text: literalColor("#F6F3EE"),
      textOnAccent: literalColor("#1E140B"),
      textMuted: literalColor("#B1AAB8"),
      border: literalColor("#3E3A46"),
      borderHover: literalColor("#6C657A"),
      accent: literalColor("#F0A35E"),
      edge: literalColor("#93889E"),
      selection: literalColor("#F6BE88"),
      branchPalette: literalPaletteColors([
        "#F0A35E",
        "#7DC9A4",
        "#7BB4F0",
        "#EB8BA4",
        "#BC99EB",
        "#E8C468",
        "#6DC9CE",
        "#E5957E",
      ]),
    },
    roles: {
      root: {
        fill: literalColor("#F0A35E"),
        stroke: literalColor("#F8C494"),
        textColor: literalColor("#1E140B"),
      },
    },
    lightColors: {
      canvas: literalColor("#FDFBF7"),
      surface: literalColor("#FFFFFF"),
      surfaceEmphasis: literalColor("#A84E0E"),
      surfaceHover: literalColor("#F4EFE6"),
      text: literalColor("#262220"),
      textOnAccent: literalColor("#FFFFFF"),
      textMuted: literalColor("#6E6560"),
      border: literalColor("#E6DFD3"),
      borderHover: literalColor("#C4B8A5"),
      accent: literalColor("#A84E0E"),
      edge: literalColor("#998B7C"),
      selection: literalColor("#A84E0E"),
      branchPalette: literalPaletteColors([
        "#A84E0E",
        "#237351",
        "#2560A6",
        "#B0385B",
        "#6D46A6",
        "#8F650E",
        "#13707A",
        "#B54638",
      ]),
    },
    lightRoles: {
      root: {
        fill: literalColor("#A84E0E"),
        stroke: literalColor("#853C08"),
        textColor: literalColor("#FFFFFF"),
      },
    },
  });
}

export function createMindMapPaletteRegistry(
  palettes: readonly MindMapPaletteSpec[],
  defaultPaletteId: string,
): MindMapPaletteRegistry {
  const palettesById = new Map<string, MindMapPaletteSpec>();
  for (const palette of palettes) {
    validateMindMapPaletteSpec(palette);
    if (palettesById.has(palette.id)) {
      throw new Error(`Duplicate mind-map palette ID "${palette.id}".`);
    }
    palettesById.set(palette.id, palette);
  }

  const defaultPalette = palettesById.get(defaultPaletteId);
  if (defaultPalette === undefined) {
    throw new Error(
      `Default mind-map palette "${defaultPaletteId}" is not registered.`,
    );
  }

  const registeredPalettes = [...palettesById.values()];
  return {
    list: () => registeredPalettes,
    has: (paletteId) => palettesById.has(paletteId),
    resolve(paletteId) {
      const palette = palettesById.get(paletteId);
      if (palette !== undefined) {
        return palette;
      }
      throw new Error(
        `Unknown mind-map palette "${paletteId}". Registered palettes: ${[
          ...palettesById.keys(),
        ].join(", ")}.`,
      );
    },
    resolveOrDefault: (paletteId) =>
      paletteId === null || paletteId === undefined
        ? defaultPalette
        : (palettesById.get(paletteId) ?? defaultPalette),
  };
}

export const BUILT_IN_MIND_MAP_PALETTE_SPECS: readonly MindMapPaletteSpec[] =
  Object.freeze([
    createPencilSketchPaletteSpec(),
    createColorfulPaletteSpec(),
    createMorandiMintPaletteSpec(),
    createRetroAutumnPaletteSpec(),
    createCoastalInkPaletteSpec(),
    createDeepLagoonPaletteSpec(),
    createCoralTidePaletteSpec(),
    createNordicFjordPaletteSpec(),
    createKyotoPaperPaletteSpec(),
    createMidnightIndigoPaletteSpec(),
    createSongCeladonPaletteSpec(),
    createSwissMonoPaletteSpec(),
    createLinearDuskPaletteSpec(),
    createStudioPastelPaletteSpec(),
  ]);

const BUILT_IN_MIND_MAP_PALETTE_IDS = new Set(
  BUILT_IN_MIND_MAP_PALETTE_SPECS.map(({ id }) => id),
);

export function isBuiltInMindMapPaletteId(value: unknown): value is string {
  return (
    typeof value === "string" && BUILT_IN_MIND_MAP_PALETTE_IDS.has(value)
  );
}

/**
 * Legacy palette IDs are never selectable again, so custom libraries cannot
 * repurpose a persisted ID whose historical meaning is still migrated.
 */
export function isLegacyMindMapPaletteId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    LEGACY_MIND_MAP_PALETTE_IDS.includes(value)
  );
}

export function validateMindMapPaletteSpec(palette: MindMapPaletteSpec): void {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(palette.id)) {
    throw new Error(`Invalid mind-map palette ID "${palette.id}".`);
  }
  if (palette.label.trim().length === 0) {
    throw new Error(`Mind-map palette "${palette.id}" requires a label.`);
  }
  const colors: readonly MindMapThemeColor[] = [
    palette.colors.canvas,
    palette.colors.surface,
    palette.colors.surfaceEmphasis,
    palette.colors.surfaceHover,
    palette.colors.text,
    palette.colors.textOnAccent,
    palette.colors.textMuted,
    palette.colors.border,
    palette.colors.borderHover,
    palette.colors.accent,
    palette.colors.edge,
    palette.colors.selection,
    ...palette.colors.branchPalette,
  ];
  const roleColors: readonly (MindMapThemeColor | undefined)[] = [
    palette.roles.root.fill,
    palette.roles.root.stroke,
    palette.roles.root.textColor,
    palette.roles.mainTopic.fill,
    palette.roles.mainTopic.stroke,
    palette.roles.mainTopic.textColor,
    palette.roles.subtopic.fill,
    palette.roles.subtopic.stroke,
    palette.roles.subtopic.textColor,
  ];
  const lightColors: readonly (MindMapThemeColor | undefined)[] =
    palette.lightColors === undefined
      ? []
      : [
          palette.lightColors.canvas,
          palette.lightColors.surface,
          palette.lightColors.surfaceEmphasis,
          palette.lightColors.surfaceHover,
          palette.lightColors.text,
          palette.lightColors.textOnAccent,
          palette.lightColors.textMuted,
          palette.lightColors.border,
          palette.lightColors.borderHover,
          palette.lightColors.accent,
          palette.lightColors.edge,
          palette.lightColors.selection,
          ...(palette.lightColors.branchPalette ?? []),
        ];
  const lightRoleColors: readonly (MindMapThemeColor | undefined)[] = [
    palette.lightRoles?.root?.fill,
    palette.lightRoles?.root?.stroke,
    palette.lightRoles?.root?.textColor,
    palette.lightRoles?.mainTopic?.fill,
    palette.lightRoles?.mainTopic?.stroke,
    palette.lightRoles?.mainTopic?.textColor,
    palette.lightRoles?.subtopic?.fill,
    palette.lightRoles?.subtopic?.stroke,
    palette.lightRoles?.subtopic?.textColor,
  ];
  for (const color of [
    ...colors,
    ...roleColors,
    ...lightColors,
    ...lightRoleColors,
  ]) {
    if (color !== undefined && !isSafePaletteColor(color)) {
      throw new Error(
        `Mind-map palette "${palette.id}" contains an unsafe color.`,
      );
    }
  }
}

function isSafePaletteColor(value: unknown): value is MindMapThemeColor {
  if (typeof value !== "object" || value === null || !("kind" in value)) {
    return false;
  }
  if (value.kind === "host") {
    return (
      "token" in value &&
      typeof value.token === "string" &&
      isSafeHostColorToken(value.token)
    );
  }
  return (
    value.kind === "literal" &&
    "value" in value &&
    typeof value.value === "string" &&
    isSafeLiteralColor(value.value)
  );
}

function literalPaletteColors(
  values: readonly string[],
): readonly MindMapThemeColor[] {
  return values.map((value) => literalColor(value));
}
