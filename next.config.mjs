/** @type {import('next').NextConfig} */
const nextConfig = {
    images: {
        // S3 sends no Cache-Control, so without this resized images expire after 60s
        minimumCacheTTL: 60 * 60 * 24 * 30,
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'sqcf.s3.ap-southeast-1.amazonaws.com',
            },
        ],
    },
};

export default nextConfig;