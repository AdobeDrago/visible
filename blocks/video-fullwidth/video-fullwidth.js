/*
 * Video Fullwidth
 * Full container-width video player referenced by a link, with optional poster image.
 * Based on the block-collection video block.
 * File videos render as a native player (poster, controls, optional .vtt captions link).
 * Options: autoplay (muted, looping playback that keeps native controls;
 * skipped under prefers-reduced-motion).
 */

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function getVideoSource(link) {
  if (link.includes('youtube') || link.includes('youtu.be')) return 'youtube';
  if (link.includes('vimeo')) return 'vimeo';
  return 'video';
}

function getVideoTypeLabel(source) {
  const labels = {
    youtube: 'YouTube video',
    vimeo: 'Vimeo video',
    video: 'video',
  };
  return labels[source] || 'video';
}

function buildIframe(src, title) {
  const wrapper = document.createElement('div');
  wrapper.className = 'video-fullwidth-embed';
  const iframe = document.createElement('iframe');
  iframe.src = src;
  iframe.title = title;
  iframe.loading = 'lazy';
  iframe.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture; encrypted-media');
  iframe.setAttribute('allowfullscreen', '');
  wrapper.append(iframe);
  return wrapper;
}

function embedYoutube(url, autoplay, background) {
  const usp = new URLSearchParams(url.search);
  let vid = usp.get('v') || '';
  if (url.hostname.includes('youtu.be')) [, vid] = url.pathname.split('/');
  const params = new URLSearchParams({ rel: '0' });
  if (autoplay || background) {
    params.set('autoplay', autoplay ? '1' : '0');
    params.set('mute', background ? '1' : '0');
    params.set('controls', background ? '0' : '1');
    params.set('loop', background ? '1' : '0');
    params.set('playsinline', background ? '1' : '0');
  }
  const src = vid
    ? `https://www.youtube.com/embed/${encodeURIComponent(vid)}?${params.toString()}`
    : `https://www.youtube.com${url.pathname}`;
  return buildIframe(src, 'Content from YouTube');
}

function embedVimeo(url, autoplay, background) {
  const [, video] = url.pathname.split('/');
  const params = new URLSearchParams();
  if (autoplay || background) {
    params.set('autoplay', autoplay ? '1' : '0');
    params.set('background', background ? '1' : '0');
  }
  const query = params.toString();
  return buildIframe(`https://player.vimeo.com/video/${video}${query ? `?${query}` : ''}`, 'Content from Vimeo');
}

function getVideoElement(source, {
  autoplay, background, poster, label, captions,
}) {
  const video = document.createElement('video');
  video.setAttribute('controls', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('preload', 'metadata');
  if (poster) video.setAttribute('poster', poster);
  if (label) video.setAttribute('aria-label', label);
  if (background) {
    // muted looping playback, as on the source; native controls stay so viewers can pause
    video.setAttribute('loop', '');
    video.muted = true;
    video.setAttribute('muted', '');
    if (autoplay) {
      video.setAttribute('autoplay', '');
      video.addEventListener('canplay', () => {
        video.play().catch(() => {});
      }, { once: true });
    }
  } else if (autoplay) {
    // only after an explicit play request from the viewer
    video.setAttribute('autoplay', '');
  }

  const sourceEl = document.createElement('source');
  sourceEl.setAttribute('src', source);
  const ext = new URL(source, window.location.href).pathname.split('.').pop().toLowerCase();
  if (ext === 'webm') sourceEl.setAttribute('type', 'video/webm');
  else if (ext === 'mp4') sourceEl.setAttribute('type', 'video/mp4');
  video.append(sourceEl);

  if (captions) {
    const track = document.createElement('track');
    track.kind = 'captions';
    track.src = captions;
    track.srclang = document.documentElement.lang || 'en';
    track.label = 'Captions';
    track.default = true;
    video.append(track);
  }
  return video;
}

function loadVideoEmbed(block, link, autoplay, background, media = {}) {
  if (block.dataset.embedLoaded === 'true') return;
  const url = new URL(link, window.location.href);
  const source = getVideoSource(link);

  if (source === 'youtube' || source === 'vimeo') {
    const embed = source === 'youtube'
      ? embedYoutube(url, autoplay, background)
      : embedVimeo(url, autoplay, background);
    block.append(embed);
    embed.querySelector('iframe').addEventListener('load', () => {
      block.dataset.embedLoaded = true;
    });
  } else {
    const videoEl = getVideoElement(link, { autoplay, background, ...media });
    block.append(videoEl);
    videoEl.addEventListener('loadedmetadata', () => {
      block.dataset.embedLoaded = true;
    }, { once: true });
  }
}

const isPosterLink = (href) => /\/is\/image\/|\.(jpe?g|png|webp|avif|gif)(\?|$)/i.test(href);
const isCaptionsLink = (href) => /\.vtt(\?|$)/i.test(href);

export default async function decorate(block) {
  const placeholder = block.querySelector('picture');
  const links = [...block.querySelectorAll('a[href]')];
  // authors may leave the poster as a link if it was not turned into a picture
  const anchor = links.find((a) => !isPosterLink(a.href) && !isCaptionsLink(a.href));
  if (!anchor) return;
  const link = anchor.href;
  const captions = links.find((a) => isCaptionsLink(a.href))?.href;
  const posterLink = links.find((a) => isPosterLink(a.href));
  const posterImg = placeholder?.querySelector('img');
  const label = posterImg?.alt || posterLink?.title || anchor.title || '';
  block.textContent = '';
  block.dataset.embedLoaded = false;

  const autoplay = block.classList.contains('autoplay');
  const source = getVideoSource(link);
  const getPoster = () => (posterImg ? (posterImg.currentSrc || posterImg.src) : (posterLink?.href || ''));

  // a file video (e.g. Scene7 MP4) is a native player with poster and controls, as on the source
  if (source === 'video') {
    const playOnLoad = autoplay && !prefersReducedMotion.matches;
    loadVideoEmbed(block, link, playOnLoad, autoplay, {
      poster: getPoster(), label, captions,
    });
    return;
  }

  if (placeholder && !autoplay) {
    block.classList.add('placeholder');
    const wrapper = document.createElement('div');
    wrapper.className = 'video-fullwidth-placeholder';
    wrapper.append(placeholder);
    const ariaLabel = `Play ${getVideoTypeLabel(source)}`;
    const play = document.createElement('div');
    play.className = 'video-fullwidth-placeholder-play';
    const button = document.createElement('button');
    button.type = 'button';
    button.title = ariaLabel;
    button.setAttribute('aria-label', ariaLabel);
    play.append(button);
    wrapper.append(play);
    wrapper.addEventListener('click', () => {
      wrapper.remove();
      loadVideoEmbed(block, link, true, false);
    });
    block.append(wrapper);
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      observer.disconnect();
      const playOnLoad = autoplay && !prefersReducedMotion.matches;
      loadVideoEmbed(block, link, playOnLoad, autoplay);
    }
  });
  observer.observe(block);
}
