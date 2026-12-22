/**
 * The address of a file under /models or /audio. Those are cached for a year
 * (netlify.toml), so each release asks for them under a new address.
 */
export const asset = (path: string) => `${path}?v=${process.env.ASSET_VERSION}`;
