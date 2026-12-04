import "server-only"

/**
 * Listening data from ListenBrainz (https://listenbrainz.org), which records
 * Spotify plays. Its API is public: no key needed. Every function returns
 * null instead of throwing, so the UI can fall back gracefully.
 */

const API = "https://api.listenbrainz.org/1"

export interface Track {
  name: string
  artist: string
  album?: string
  image?: string
  url: string
  nowPlaying: boolean
  /** Unix seconds; missing while now playing */
  playedAt?: number
}

export interface TopTrack {
  name: string
  artist: string
  url: string
  playcount: number
  image?: string
}

export const listenbrainzUser = () => process.env.LISTENBRAINZ_USERNAME || "AlirezaPrz"
const profileUrl = () => `https://listenbrainz.org/user/${listenbrainzUser()}/`

interface ListenMetadata {
  track_name: string
  artist_name: string
  release_name?: string
  additional_info?: { origin_url?: string; spotify_id?: string }
  mbid_mapping?: { recording_mbid?: string; caa_id?: number; caa_release_mbid?: string }
}

interface Listen {
  listened_at?: number
  playing_now?: boolean
  track_metadata: ListenMetadata
}

async function get<T>(path: string, init: RequestInit & { next?: { revalidate: number } }): Promise<T | null> {
  try {
    const res = await fetch(`${API}${path}`, { ...init, signal: AbortSignal.timeout(6000) })
    if (res.status === 204) return null // no data yet (e.g. stats not computed)
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

/** Cover Art Archive thumbnail for a release, when MusicBrainz knows it. */
function caaImage(releaseMbid?: string, caaId?: number) {
  return releaseMbid && caaId ? `https://coverartarchive.org/release/${releaseMbid}/${caaId}-250.jpg` : undefined
}

/** Spotify's public oEmbed gives a track's cover without any login. Cached for a week. */
async function spotifyCover(trackUrl?: string): Promise<string | undefined> {
  if (!trackUrl?.startsWith("https://open.spotify.com/")) return undefined
  try {
    const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(trackUrl)}`, {
      next: { revalidate: 604800 },
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return undefined
    const data = (await res.json()) as { thumbnail_url?: string }
    return data.thumbnail_url
  } catch {
    return undefined
  }
}

async function toTrack(listen: Listen): Promise<Track> {
  const m = listen.track_metadata
  const spotifyUrl = m.additional_info?.origin_url ?? m.additional_info?.spotify_id
  const mbid = m.mbid_mapping?.recording_mbid
  return {
    name: m.track_name,
    artist: m.artist_name,
    album: m.release_name,
    image: (await spotifyCover(spotifyUrl)) ?? caaImage(m.mbid_mapping?.caa_release_mbid, m.mbid_mapping?.caa_id),
    url: spotifyUrl ?? (mbid ? `https://musicbrainz.org/recording/${mbid}` : profileUrl()),
    nowPlaying: Boolean(listen.playing_now),
    playedAt: listen.listened_at,
  }
}

/** What's playing right now (if anything) followed by the latest listens. */
export async function getRecentTracks(limit = 6): Promise<Track[] | null> {
  const user = encodeURIComponent(listenbrainzUser())
  const [now, recent] = await Promise.all([
    get<{ payload: { listens: Listen[] } }>(`/user/${user}/playing-now`, { cache: "no-store" }),
    get<{ payload: { listens: Listen[] } }>(`/user/${user}/listens?count=${limit}`, { cache: "no-store" }),
  ])
  if (!now && !recent) return null
  const listens = [...(now?.payload.listens ?? []), ...(recent?.payload.listens ?? [])].slice(0, limit)
  return Promise.all(listens.map(toTrack))
}

/** Most-played tracks this calendar month (ListenBrainz recomputes stats periodically). Cached 1 h. */
export async function getTopTracks(limit = 5): Promise<TopTrack[] | null> {
  const user = encodeURIComponent(listenbrainzUser())
  const data = await get<{
    payload: {
      recordings: {
        track_name: string
        artist_name: string
        listen_count: number
        recording_mbid?: string
        caa_id?: number
        caa_release_mbid?: string
      }[]
    }
  }>(`/stats/user/${user}/recordings?range=this_month&count=${limit}`, { next: { revalidate: 3600 } })
  if (!data) return []
  return data.payload.recordings.slice(0, limit).map((r) => ({
    name: r.track_name,
    artist: r.artist_name,
    url: r.recording_mbid ? `https://musicbrainz.org/recording/${r.recording_mbid}` : profileUrl(),
    playcount: r.listen_count,
    image: caaImage(r.caa_release_mbid, r.caa_id),
  }))
}
