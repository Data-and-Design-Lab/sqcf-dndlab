/** @type {import('next').NextConfig} */

// Pictures and videos are served from the SQCF server's media folder (see MIGRATION_PLAN.md).
// MEDIA_BASE_URL defaults to the live site, so laptops/PCs show the real files too.
const mediaBase = new URL(process.env.MEDIA_BASE_URL || 'https://sqcf.dndlab.xyz/media');

const nextConfig = {
    images: {
        // Media files never change after upload (new uploads get new names), so cache resized copies for 30 days
        minimumCacheTTL: 60 * 60 * 24 * 30,
        remotePatterns: [
            {
                protocol: mediaBase.protocol.replace(':', ''),
                hostname: mediaBase.hostname,
                port: mediaBase.port,
                pathname: `${mediaBase.pathname.replace(/\/$/, '')}/**`,
            },
            { protocol: 'https', hostname: 'sqcf.dndlab.xyz', pathname: '/media/**' },
            // Old links, until every row has been moved to the media folder
            { protocol: 'https', hostname: 'sqcf.s3.ap-southeast-1.amazonaws.com' },
        ],
    },
    async redirects() {
        // The old admin pages now live in one place
        return [{ source: '/dev/:path*', destination: '/admin', permanent: false }];
    },
};

export default nextConfig;
