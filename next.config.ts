import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  images: {
    qualities: [75],
    remotePatterns: [
      // Letterboxd posters (from the RSS feed)
      { protocol: "https", hostname: "a.ltrbxd.com" },
      // Album art: Spotify covers (via oEmbed) and the Cover Art Archive (MusicBrainz)
      { protocol: "https", hostname: "**.spotifycdn.com" },
      { protocol: "https", hostname: "i.scdn.co" },
      { protocol: "https", hostname: "coverartarchive.org" },
      // Favourite film posters (Wikipedia)
      { protocol: "https", hostname: "upload.wikimedia.org" },
    ],
  },
}

export default nextConfig
