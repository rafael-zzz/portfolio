import {
  PLAYLIST_IDS,
  PLAYLISTS,
  isPlaylistId,
  type PlaylistId,
  type Track,
} from "@/features/chrome/model/playlists";
import type { Messages } from "@/i18n/schema";

/**
 * The persistent music player. One instance lives for the whole session: the
 * layout's custom swap keeps the element (and the YouTube iframe inside it)
 * in place across client-side navigations.
 */

type PlayerCopy = Messages["player"];

interface PlayerState {
  playlistId: PlaylistId;
  trackIndex: number;
  volume: number;
  isPlaying: boolean;
  resumeTime: number;
  isClosed: boolean;
}

/** The slice of the YouTube IFrame API this player uses. */
type VideoRequest = string | { videoId: string; startSeconds: number };

interface YouTubePlayer {
  setVolume(volume: number): void;
  playVideo(): void;
  pauseVideo(): void;
  loadVideoById(request: VideoRequest): void;
  cueVideoById?(request: VideoRequest): void;
  getCurrentTime?(): number;
  getPlayerState?(): number;
}

interface YouTubeApi {
  Player: new (
    host: HTMLElement,
    options: {
      height: string;
      width: string;
      videoId: string;
      playerVars: Record<string, number>;
      events: {
        onReady: () => void;
        onStateChange: (event: { data: number }) => void;
        onError: () => void;
      };
    },
  ) => YouTubePlayer;
  PlayerState: { ENDED: number; PLAYING: number; PAUSED: number; BUFFERING?: number; CUED: number };
}

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
    /** Exposed for the e2e suite, which drives playback through it. */
    __stereoPlayer?: StereoPlayer;
  }
}

const STORAGE_KEY = "stereoPlayerState";
/**
 * Whether this tab was playing. Per tab, unlike the rest of the state, so a full
 * page load carries on but a new tab or a later visit does not start by itself.
 */
const SESSION_KEY = "stereoPlayerWasPlaying";
/** How long a load may take to start before we assume autoplay was blocked. */
const AUTOPLAY_GRACE_MS = 1500;
const DEFAULT_VOLUME = 30;
const MIN_VOLUME = 0;
const MAX_VOLUME = 100;

/**
 * Below this width there is no sidebar column to dock into, so the player
 * floats over the page and starts collapsed to stay out of the content's way.
 * Keep in step with the media queries in MusicPlayer.astro.
 */
const FLOATING_MEDIA_QUERY = "(max-width: 1023.98px)";

/** Set on <html> while the desktop sidebar is hidden (see Sidebar.astro). */
const SIDEBAR_COLLAPSED_ATTRIBUTE = "data-sidebar-collapsed";

const clampVolume = (value: number) => Math.min(MAX_VOLUME, Math.max(MIN_VOLUME, value));

class StereoPlayer extends HTMLElement {
  player: YouTubePlayer | null = null;
  state: PlayerState;

  private copy: PlayerCopy | null = null;
  private ytHooked = false;
  private scriptInjected = false;
  private listenersInitialized = false;
  private floatingStateInitialized = false;
  /** The API's methods only exist on the player once onReady has fired. */
  private ready = false;
  /** What the visitor asked for; state.isPlaying is what is actually audible. */
  private wantsPlayback = false;
  private consecutiveErrors = 0;
  private autoplayTimer = 0;

  constructor() {
    super();
    this.state = this.loadState() ?? this.createInitialState();
    this.wantsPlayback = this.loadSessionIntent();

    this.onBeforeSwap = this.onBeforeSwap.bind(this);
    this.onAfterSwap = this.onAfterSwap.bind(this);
    this.onVisibilityChange = this.onVisibilityChange.bind(this);
    this.onResize = this.onResize.bind(this);
    this.resumeOnGesture = this.resumeOnGesture.bind(this);
  }

  connectedCallback() {
    window.__stereoPlayer = this;
    // Wait for children to be parsed if not already present
    if (this.querySelector("#stereo-volume")) {
      this.init();
    } else {
      requestAnimationFrame(() => this.init());
    }
  }

  disconnectedCallback() {
    document.removeEventListener("astro:before-swap", this.onBeforeSwap);
    document.removeEventListener("astro:after-swap", this.onAfterSwap);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    document.removeEventListener("sidebar:toggle", this.onResize);
    window.removeEventListener("resize", this.onResize);
    this.disarmResume();
    window.clearTimeout(this.autoplayTimer);
    // Keep teardown symmetric with setupListeners so a future remount re-registers.
    this.listenersInitialized = false;
  }

  private init() {
    this.readCopy();
    this.bootstrap();
    this.setupListeners();
  }

  private createInitialState(): PlayerState {
    return {
      playlistId: PLAYLIST_IDS[0],
      trackIndex: 0,
      volume: DEFAULT_VOLUME,
      isPlaying: false,
      resumeTime: 0,
      isClosed: true,
    };
  }

  private loadState(): PlayerState | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return this.normalizeState(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  private normalizeState(candidate: unknown): PlayerState {
    const base = this.createInitialState();
    if (!candidate || typeof candidate !== "object") return base;

    const stored = candidate as Partial<Record<keyof PlayerState, unknown>>;
    const playlistId = isPlaylistId(stored.playlistId) ? stored.playlistId : base.playlistId;
    const trackCount = PLAYLISTS[playlistId].tracks.length;
    const storedIndex = Number(stored.trackIndex) || 0;

    return {
      playlistId,
      trackIndex: trackCount > 0 ? ((storedIndex % trackCount) + trackCount) % trackCount : 0,
      volume: clampVolume(Number(stored.volume) || 0),
      // Nothing is audible until the player says so.
      isPlaying: false,
      resumeTime: Math.max(0, Number(stored.resumeTime) || 0),
      isClosed: Boolean(stored.isClosed),
    };
  }

  private persistState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      return;
    }
  }

  private loadSessionIntent(): boolean {
    try {
      return window.sessionStorage.getItem(SESSION_KEY) === "true";
    } catch {
      return false;
    }
  }

  private setIntent(wantsPlayback: boolean) {
    this.wantsPlayback = wantsPlayback;
    try {
      window.sessionStorage.setItem(SESSION_KEY, String(wantsPlayback));
    } catch {
      return;
    }
  }

  /**
   * After a full page load browsers refuse to start audio before the visitor
   * interacts. Pick the music up again at the first click or key press.
   */
  private expectPlayback() {
    window.clearTimeout(this.autoplayTimer);
    this.autoplayTimer = window.setTimeout(() => {
      if (!this.wantsPlayback || this.state.isPlaying) return;
      const current = this.player?.getPlayerState?.();
      if (current !== undefined && current === window.YT?.PlayerState.BUFFERING) return;
      document.addEventListener("click", this.resumeOnGesture, { capture: true });
      document.addEventListener("keydown", this.resumeOnGesture, { capture: true });
    }, AUTOPLAY_GRACE_MS);
  }

  private disarmResume() {
    document.removeEventListener("click", this.resumeOnGesture, { capture: true });
    document.removeEventListener("keydown", this.resumeOnGesture, { capture: true });
  }

  private resumeOnGesture(event: Event) {
    this.disarmResume();
    // The player's own buttons decide for themselves.
    if (event.target instanceof Node && this.contains(event.target)) return;
    if (this.wantsPlayback && !this.state.isPlaying) this.player?.playVideo();
  }

  private get tracks(): Track[] {
    return PLAYLISTS[this.state.playlistId].tracks;
  }

  private get currentTrack(): Track | undefined {
    return this.tracks[this.state.trackIndex];
  }

  private node<T extends HTMLElement = HTMLElement>(id: string): T | null {
    return this.querySelector<T>(`#${id}`);
  }

  /**
   * The element outlives the page it was rendered for, so its labels come from
   * the live body rather than its own markup. The layout's swap refreshes that
   * attribute on every navigation, which is what makes a locale switch reach us.
   */
  private readCopy() {
    try {
      const raw = document.body.dataset.stereoCopy;
      this.copy = raw ? (JSON.parse(raw) as PlayerCopy) : null;
    } catch {
      this.copy = null;
    }
  }

  private applyCopy() {
    const copy = this.copy;
    if (!copy) return;

    const label = (id: string, text: string | null, ariaLabel?: string) => {
      const element = this.node(id);
      if (!element) return;
      if (text !== null) element.textContent = text;
      if (ariaLabel) element.setAttribute("aria-label", ariaLabel);
    };

    this.setAttribute("aria-label", copy.regionLabel);
    label("stereo-close", copy.closeText, copy.closeLabel);
    label("stereo-reopen", copy.openText, copy.openLabel);
    label("stereo-rewind", copy.previousText, copy.previousLabel);
    label("stereo-skip", copy.nextText, copy.nextLabel);
    label("stereo-toggle", null, copy.toggleLabel);
    label("stereo-genre-label", copy.genreLabel);
    label("stereo-volume-label", copy.volumeLabel);
  }

  private bootstrap() {
    this.syncUI();

    if (window.YT?.Player) {
      this.mountPlayer();
      return;
    }

    if (!this.ytHooked) {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof previous === "function") previous();
        this.mountPlayer();
      };
      this.ytHooked = true;
    }

    if (!this.scriptInjected) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(script);
      this.scriptInjected = true;
    }
  }

  private setupListeners() {
    if (this.listenersInitialized) return;

    this.addEventListener("input", (event) => {
      const target = event.target;
      if (target instanceof HTMLInputElement && target.id === "stereo-volume") {
        this.setVolume(Number(target.value));
      }
    });

    this.addEventListener("click", (event) => {
      const button = event.target instanceof Element ? event.target.closest("button") : null;
      if (!button) return;

      if (button.id === "stereo-toggle") this.togglePlayback();
      if (button.id === "stereo-rewind") this.jumpTrack(-1);
      if (button.id === "stereo-skip") this.jumpTrack(1);
      if (button.id === "stereo-close") this.closePlayer();
      if (button.id === "stereo-reopen") this.reopenPlayer();
    });

    this.addEventListener("change", (event) => {
      const target = event.target;
      if (target instanceof HTMLSelectElement && target.id === "stereo-genre") {
        this.changePlaylist(target.value);
      }
    });

    document.addEventListener("astro:before-swap", this.onBeforeSwap);
    document.addEventListener("astro:after-swap", this.onAfterSwap);
    window.addEventListener("resize", this.onResize);
    document.addEventListener("sidebar:toggle", this.onResize);
    document.addEventListener("visibilitychange", this.onVisibilityChange);

    this.listenersInitialized = true;
  }

  private onBeforeSwap() {
    this.snapshot();
  }

  private onAfterSwap() {
    this.readCopy();
    this.syncUI();
  }

  private onVisibilityChange() {
    if (document.visibilityState === "hidden") this.snapshot();
  }

  private onResize() {
    this.applyVisibility();
  }

  private mountPlayer() {
    const host = this.node("stereo-youtube-player");
    if (!host) return;

    if (this.player && typeof this.player.getPlayerState === "function") {
      this.syncIsPlayingFromAPI();
      return;
    }

    const api = window.YT;
    const track = this.currentTrack;
    if (!api?.Player || !track) return;

    this.player = new api.Player(host, {
      height: "1",
      width: "1",
      videoId: track.videoId,
      playerVars: {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
      },
      events: {
        onReady: () => {
          this.ready = true;
          this.player?.setVolume(this.state.volume);
          this.loadTrack(this.state.trackIndex, {
            autoplay: this.wantsPlayback,
            startAtSeconds: this.state.resumeTime,
          });
          if (this.wantsPlayback) this.expectPlayback();
        },
        onStateChange: (event) => {
          const states = window.YT?.PlayerState;
          if (!states) return;

          if (event.data === states.PLAYING) {
            this.state.isPlaying = true;
            this.consecutiveErrors = 0;
            this.setIntent(true);
            this.disarmResume();
            this.syncUI();
            this.persistState();
          } else if (event.data === states.CUED) {
            this.state.isPlaying = false;
            this.syncUI();
            // Play was pressed while the embed was still cueing its first video.
            if (this.wantsPlayback) this.player?.playVideo();
          } else if (event.data === states.PAUSED) {
            this.state.isPlaying = false;
            this.setIntent(false);
            this.syncUI();
            this.snapshot();
          } else if (event.data === states.ENDED) {
            // Only a playing track ends, whatever was reported just before it did.
            this.setIntent(true);
            this.jumpTrack(1);
          }
        },
        onError: () => this.skipUnavailableTrack(),
      },
    });
  }

  private syncUI() {
    this.applyCopy();

    const copy = this.copy;
    const track = this.currentTrack;
    const { isPlaying } = this.state;

    const volume = this.node<HTMLInputElement>("stereo-volume");
    if (volume) volume.value = String(this.state.volume);

    const genre = this.node<HTMLSelectElement>("stereo-genre");
    if (genre) {
      if (genre.options.length !== PLAYLIST_IDS.length) {
        genre.replaceChildren(
          ...PLAYLIST_IDS.map((id) => {
            const option = document.createElement("option");
            option.value = id;
            option.textContent = PLAYLISTS[id].label;
            return option;
          }),
        );
      }
      genre.value = this.state.playlistId;
    }

    const trackNode = this.node("stereo-track");
    if (trackNode) {
      trackNode.textContent = track?.title ?? copy?.noTrackText ?? "";
      trackNode.title = track?.title ?? "";
    }

    const toggle = this.node("stereo-toggle");
    if (toggle && copy) toggle.textContent = isPlaying ? copy.pauseText : copy.playText;

    const status = this.node("stereo-status");
    if (status && copy) {
      const prefix = isPlaying ? copy.playingText : copy.readyText;
      if (this.allTracksFailed) status.textContent = copy.unavailableText;
      else status.textContent = track ? `${prefix}: ${track.title}` : copy.noTrackText;
    }

    // Styling hangs off this attribute rather than inline colours.
    this.toggleAttribute("data-stereo-playing", isPlaying);
    this.applyVisibility();
  }

  private syncIsPlayingFromAPI() {
    const states = window.YT?.PlayerState;
    if (!this.player || !states || typeof this.player.getPlayerState !== "function") return;

    const current = this.player.getPlayerState();
    if (current === states.PLAYING || current === states.BUFFERING) {
      this.state.isPlaying = true;
    } else if (current === states.PAUSED || current === states.CUED) {
      this.state.isPlaying = false;
    }
    this.syncUI();
  }

  private applyVisibility() {
    const isFloating =
      window.matchMedia(FLOATING_MEDIA_QUERY).matches ||
      document.documentElement.hasAttribute(SIDEBAR_COLLAPSED_ATTRIBUTE);

    // Docked in the sidebar column: always open, there is nothing to cover.
    if (!isFloating) {
      this.floatingStateInitialized = false;
      this.state.isClosed = false;
      this.removeAttribute("data-stereo-closed");
      return;
    }

    if (!this.floatingStateInitialized) {
      this.state.isClosed = true;
      this.floatingStateInitialized = true;
      this.persistState();
    }

    if (this.state.isClosed) {
      this.setAttribute("data-stereo-closed", "true");
    } else {
      this.removeAttribute("data-stereo-closed");
    }
  }

  private setVolume(value: number) {
    this.state.volume = clampVolume(value);
    if (this.player && typeof this.player.setVolume === "function") {
      this.player.setVolume(this.state.volume);
    }
    this.persistState();
  }

  private snapshot() {
    if (this.player && typeof this.player.getCurrentTime === "function") {
      this.state.resumeTime = Number(this.player.getCurrentTime()) || 0;
    }
    this.syncIsPlayingFromAPI();
    this.persistState();
  }

  private loadTrack(index: number, options: { autoplay?: boolean; startAtSeconds?: number } = {}) {
    const tracks = this.tracks;
    if (!tracks.length) return;

    this.state.trackIndex = ((index % tracks.length) + tracks.length) % tracks.length;
    this.state.resumeTime = options.startAtSeconds || 0;
    this.persistState();
    this.syncUI();

    if (!this.player || !this.ready) return;
    const track = tracks[this.state.trackIndex];
    const request: VideoRequest =
      this.state.resumeTime > 0
        ? { videoId: track.videoId, startSeconds: this.state.resumeTime }
        : track.videoId;

    if (options.autoplay) {
      this.player.loadVideoById(request);
    } else if (typeof this.player.cueVideoById === "function") {
      this.player.cueVideoById(request);
    } else {
      this.player.loadVideoById(request);
      this.player.pauseVideo();
    }
  }

  private jumpTrack(step: number) {
    this.loadTrack(this.state.trackIndex + step, {
      autoplay: this.wantsPlayback,
      startAtSeconds: 0,
    });
  }

  private get allTracksFailed() {
    return this.consecutiveErrors >= this.tracks.length;
  }

  /** Removed or not embeddable. Try the next one, but go round the playlist only once. */
  private skipUnavailableTrack() {
    this.consecutiveErrors += 1;
    this.state.isPlaying = false;
    if (this.allTracksFailed) {
      this.setIntent(false);
      this.syncUI();
      return;
    }
    this.jumpTrack(1);
  }

  private changePlaylist(id: string) {
    if (!isPlaylistId(id)) return;
    this.state.playlistId = id;
    this.state.trackIndex = 0;
    this.state.resumeTime = 0;
    this.consecutiveErrors = 0;
    this.loadTrack(0, { autoplay: this.wantsPlayback, startAtSeconds: 0 });
  }

  private togglePlayback() {
    const shouldPlay = !this.state.isPlaying;
    this.setIntent(shouldPlay);
    // Not loaded yet: onReady acts on the intent.
    if (!this.player || !this.ready) return;

    if (!shouldPlay) {
      this.player.pauseVideo();
    } else if (this.allTracksFailed) {
      this.consecutiveErrors = 0;
      this.loadTrack(this.state.trackIndex, { autoplay: true });
    } else {
      this.player.playVideo();
    }
  }

  private closePlayer() {
    this.floatingStateInitialized = true;
    this.state.isClosed = true;
    this.applyVisibility();
    this.persistState();
  }

  private reopenPlayer() {
    this.floatingStateInitialized = true;
    this.state.isClosed = false;
    this.applyVisibility();
    this.syncUI();
    this.persistState();
  }
}

if (!customElements.get("stereo-player")) {
  customElements.define("stereo-player", StereoPlayer);
}
