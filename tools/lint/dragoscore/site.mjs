// Keep one entry per migrated page. Both sites serve the home page at /m/home.
export const routes = ['/m/home'];
export const previewDomain = 'visible--adobedrago.aem.page';
export const live = 'https://www.visible.com';

export function previewFor(branch) {
  if (!['main', 'code-checks'].includes(branch)) throw Error('Unsupported audit branch');
  return `https://${branch}--${previewDomain}`;
}

export const branch = process.env.DRAGOSCORE_BRANCH || 'main';
export const preview = previewFor(branch);

export function routeUrl(base, route) {
  return new URL(route, base).href;
}
