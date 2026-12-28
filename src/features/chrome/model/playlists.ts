export interface Track {
  title: string;
  /** YouTube video id. */
  videoId: string;
}

export interface Playlist {
  label: string;
  tracks: Track[];
}

export const PLAYLISTS = {
  electronic: {
    label: "Electronic",
    tracks: [
      { title: "Daft Punk - Get Lucky", videoId: "5NV6Rdv1a3I" },
      { title: "Gorillaz - Feel Good Inc.", videoId: "HyHNuVaZJ-k" },
      { title: "Kavinsky - Nightcall", videoId: "MV_3Dpw-BRY" },
      { title: "Jamiroquai - Virtual Insanity", videoId: "4JkIs37a2JE" },
      { title: "The Weeknd - Blinding Lights", videoId: "4NRXx6U8ABQ" },
      { title: "Tame Impala - Let It Happen", videoId: "pFptt7Cargc" },
      { title: "The Strokes - Reptilia", videoId: "b8-tXG8KrWs" },
    ],
  },
  nuMetal: {
    label: "Nu Metal",
    tracks: [
      { title: "Tool - Lateralus", videoId: "Y7JG63IuaWs" },
      { title: "Linkin Park - Papercut", videoId: "2K-evRnwcSc" },
      { title: "Tool - Schism", videoId: "80RtBeB61LE" },
      { title: "Tool - Sober", videoId: "ouVedNg-6WQ" },
      { title: "Tool - Vicarious", videoId: "N26N7lQHNW8" },
      { title: "Linkin Park - Numb", videoId: "kXYiU_JCYtU" },
      { title: "Limp Bizkit - Break Stuff", videoId: "ZpUYjpKg9KY" },
    ],
  },
} satisfies Record<string, Playlist>;

export type PlaylistId = keyof typeof PLAYLISTS;

export const PLAYLIST_IDS = Object.keys(PLAYLISTS) as PlaylistId[];

export function isPlaylistId(value: unknown): value is PlaylistId {
  return typeof value === "string" && (PLAYLIST_IDS as string[]).includes(value);
}
