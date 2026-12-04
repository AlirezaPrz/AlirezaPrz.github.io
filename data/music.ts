/**
 * Music section. Live data comes from ListenBrainz, which records my Spotify plays. This file holds
 * the bits that don't change often.
 */
export const music = {
  /**
   * Spotify playlist to embed. Open the playlist in Spotify → Share →
   * Copy link, and paste the ID part: open.spotify.com/playlist/<THIS PART>.
   * Set to null to hide the embed.
   */
  spotifyPlaylistId: "4ccYbxZ1zh1demJQLTbsfw" as string | null,
  playlistBlurb: "The playlist I'd put on if you got in my car.",
}
