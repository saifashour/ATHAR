// This module is shared by the Vite build and the API. Only the public
// release ID should ever be embedded in the browser bundle.
export function releaseId(env: NodeJS.ProcessEnv, fallback: string) {
  const revision = [
    env.RENDER_GIT_COMMIT,
    env.VERCEL_GIT_COMMIT_SHA,
    env.ATHAR_REVISION,
    env.COMMIT_SHA,
    env.GITHUB_SHA,
    env.RAILWAY_GIT_COMMIT_SHA,
  ].find((value) => value && /^[a-zA-Z0-9._-]+$/.test(value));
  return revision?.slice(0, 12) || fallback;
}
