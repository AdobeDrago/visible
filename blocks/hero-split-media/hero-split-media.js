/*
 * Hero Split Media
 * Media (image or looping video) on one side, eyebrow / heading / text / CTA on the other.
 *
 * Authoring (defensive):
 *   Row 1: media cell  - one or more pictures and/or video links (.mp4, .webm, scene7 /is/content/)
 *          Multiple pictures or videos are responsive alternatives in the order
 *          desktop, tablet, mobile (two items = desktop, mobile).
 *   Row 2: content cell - optional eyebrow paragraph, heading, text, CTA link(s), small print.
 *   A single row with two cells (media | content) is also accepted.
 *
 * Option `background-image`: the FIRST row holds 1-3 background pictures
 * (desktop, tablet, mobile; two = desktop, mobile) drawn behind the whole banner.
 * The remaining rows follow the contract above. If the first row is not
 * picture-only, the option is ignored and the block renders as without it.
 */

const MOBILE_QUERY = '(max-width: 767px)';
const TABLET_QUERY = '(max-width: 1023px)';

function isVideoLink(a) {
  try {
    const url = new URL(a.href, window.location.href);
    return /\.(mp4|webm|mov|m4v)$/i.test(url.pathname) || /\/is\/content\//i.test(url.pathname);
  } catch (e) {
    return false;
  }
}

function isMediaCell(cell) {
  if (!cell) return false;
  if (cell.querySelector('h1, h2, h3, h4, h5, h6')) return false;
  const hasPicture = !!cell.querySelector('picture, img');
  const hasVideo = [...cell.querySelectorAll('a')].some(isVideoLink);
  if (!hasPicture && !hasVideo) return false;
  // media cell holds nothing but media and video links
  const text = [...cell.querySelectorAll('a')].filter(isVideoLink)
    .reduce((acc, a) => acc.replace(a.textContent, ''), cell.textContent);
  return text.trim().length === 0;
}

function deviceSlots(count) {
  if (count >= 3) return ['desktop', 'tablet', 'mobile'];
  if (count === 2) return ['desktop', 'mobile'];
  return ['all'];
}

function buildVideo(links, poster) {
  const video = document.createElement('video');
  video.muted = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('loop', '');
  video.setAttribute('preload', 'metadata');
  if (poster) video.setAttribute('poster', poster);

  const slots = deviceSlots(links.length);
  const ordered = links.slice(0, slots.length).map((href, i) => ({ href, slot: slots[i] }));
  // most specific media query first; desktop (no media) last
  const priority = {
    mobile: 0, tablet: 1, desktop: 2, all: 3,
  };
  ordered.sort((a, b) => priority[a.slot] - priority[b.slot]);
  ordered.forEach(({ href, slot }) => {
    const source = document.createElement('source');
    source.src = href;
    const ext = new URL(href, window.location.href).pathname.split('.').pop().toLowerCase();
    source.type = ext === 'webm' ? 'video/webm' : 'video/mp4';
    if (slot === 'mobile') source.media = MOBILE_QUERY;
    if (slot === 'tablet') source.media = TABLET_QUERY;
    video.append(source);
  });

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion) {
    video.setAttribute('autoplay', '');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && !video.dataset.userPaused) video.play().catch(() => {});
        else if (!entry.isIntersecting) video.pause();
      });
    });
    observer.observe(video);
  }
  return video;
}

const ICON_PATHS = {
  pause: 'M12 1C5.93349 1 1 5.93348 1 12C1 18.0665 5.93349 23 12 23C18.0665 23 23 18.0665 23 12C23 5.93348 18.0665 1 12 1ZM12 21.625C6.69358 21.625 2.375 17.3064 2.375 12C2.375 6.69358 6.69358 2.375 12 2.375C17.3064 2.375 21.625 6.69358 21.625 12C21.625 17.3064 17.3064 21.625 12 21.625ZM11.3111 8.56108V15.4816C11.3111 15.8602 11.0036 16.1677 10.625 16.1677C10.2464 16.1677 9.93608 15.8602 9.93608 15.4816V8.56108C9.93608 8.18245 10.2435 7.875 10.625 7.875C11.0065 7.875 11.3111 8.18245 11.3111 8.56108ZM14.0611 8.56108V15.4816C14.0611 15.8602 13.7536 16.1677 13.375 16.1677C12.9964 16.1677 12.6889 15.8602 12.6889 15.4816V8.56108C12.6889 8.18245 12.9964 7.875 13.375 7.875C13.7536 7.875 14.0611 8.18245 14.0611 8.56108Z',
  play: 'M12 1C5.93349 1 1 5.93349 1 12C1 18.0665 5.93349 23 12 23C18.0665 23 23 18.0665 23 12C23 5.93349 18.0665 1 12 1ZM12 21.625C6.69358 21.625 2.375 17.3064 2.375 12C2.375 6.69359 6.69358 2.375 12 2.375C17.3064 2.375 21.625 6.69359 21.625 12C21.625 17.3064 17.3064 21.625 12 21.625ZM15.2795 10.6819L10.8727 8.04297C10.3944 7.75829 9.8222 7.74974 9.3354 8.02588C8.85145 8.29917 8.56108 8.79736 8.56108 9.35248V14.6418C8.56108 15.1998 8.85145 15.6951 9.3354 15.9713C9.57169 16.1051 9.8279 16.1706 10.087 16.1706C10.3574 16.1706 10.6278 16.0965 10.8727 15.9485L15.2795 13.2981C15.7435 13.0192 16.0197 12.5295 16.0197 11.9886C16.0197 11.4477 15.7407 10.9581 15.2767 10.6819H15.2795ZM14.5735 12.1196L10.1667 14.7699C10.104 14.8069 10.0499 14.7927 10.0158 14.7699C9.98163 14.75 9.93892 14.7101 9.93892 14.639V9.34964C9.93892 9.27847 9.98163 9.23861 10.0158 9.21868C10.0357 9.2073 10.0613 9.19876 10.0898 9.19876C10.1126 9.19876 10.1382 9.20445 10.1667 9.22153L14.5735 11.8605C14.6333 11.8975 14.6475 11.9516 14.6475 11.9886C14.6475 12.0256 14.6361 12.0826 14.5735 12.1167V12.1196Z',
};

/* pause / play toggle for the looping video (WCAG 2.2.2) */
function buildVideoControl(video) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'hero-split-media-video-control';
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(svgNS, 'path');
  svg.append(path);
  button.append(svg);

  const update = () => {
    const playing = !video.paused;
    button.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
    button.dataset.playing = String(playing);
    path.setAttribute('d', playing ? ICON_PATHS.pause : ICON_PATHS.play);
  };
  button.addEventListener('click', () => {
    if (video.paused) {
      delete video.dataset.userPaused;
      video.play().catch(() => {});
    } else {
      video.dataset.userPaused = 'true';
      video.pause();
    }
  });
  video.addEventListener('play', update);
  video.addEventListener('pause', update);
  update();
  return button;
}

function decorateMedia(cell) {
  cell.className = 'hero-split-media-media';
  const videoLinks = [...cell.querySelectorAll('a')].filter(isVideoLink);
  const pictures = [...cell.querySelectorAll('picture')];
  const looseImgs = [...cell.querySelectorAll('img')].filter((img) => !img.closest('picture'));

  if (videoLinks.length) {
    const firstImg = pictures[0]?.querySelector('img') || looseImgs[0];
    const poster = firstImg ? (firstImg.currentSrc || firstImg.src) : '';
    const video = buildVideo(videoLinks.map((a) => a.href), poster);
    cell.replaceChildren(video, buildVideoControl(video));
    cell.classList.add('hero-split-media-video');
    return;
  }

  const media = [...pictures, ...looseImgs];
  const slots = deviceSlots(media.length);
  const wrapper = document.createElement('div');
  wrapper.className = 'hero-split-media-images';
  media.slice(0, slots.length).forEach((el, i) => {
    el.classList.add(`hero-split-media-image-${slots[i]}`);
    wrapper.append(el);
  });
  cell.replaceChildren(wrapper);
}

/*
 * A cell that starts with a bare picture (a Dynamic Media link unwrapped by scripts.js)
 * is wrapped whole in one <p> by aem.js wrapTextNodes, nesting the heading and text
 * inside it. Lift block children back out; inline runs (the picture) keep a <p> each.
 */
function unwrapNestedParagraphs(cell) {
  const BLOCK_TAGS = /^(H[1-6]|P|UL|OL|DIV)$/;
  [...cell.querySelectorAll(':scope > p')].forEach((p) => {
    if (![...p.children].some((child) => BLOCK_TAGS.test(child.tagName))) return;
    const nodes = [];
    let run = null;
    [...p.childNodes].forEach((node) => {
      if (node.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.test(node.tagName)) {
        run = null;
        nodes.push(node);
        return;
      }
      if (!run) {
        if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) return;
        run = document.createElement('p');
        nodes.push(run);
      }
      run.append(node);
    });
    p.replaceWith(...nodes);
  });
}

function decorateContent(cell) {
  cell.className = 'hero-split-media-content';
  unwrapNestedParagraphs(cell);
  const heading = cell.querySelector('h1, h2, h3, h4, h5, h6');

  // eyebrow: paragraph(s) before the heading
  if (heading) {
    let prev = heading.previousElementSibling;
    while (prev) {
      if (prev.tagName === 'P') prev.classList.add('hero-split-media-eyebrow');
      prev = prev.previousElementSibling;
    }
  }

  // CTA paragraphs: paragraphs containing only links
  let ctaFound = false;
  [...cell.querySelectorAll(':scope > p')].forEach((p) => {
    const links = p.querySelectorAll('a');
    if (!links.length) {
      if (ctaFound) p.classList.add('hero-split-media-fineprint');
      return;
    }
    // whitespace between links ("<strong><a/></strong> <em><a/></em>") still counts as links only
    const squash = (text) => text.replace(/\s+/g, '');
    const linkText = [...links].reduce((acc, a) => acc + a.textContent, '');
    if (squash(p.textContent) === squash(linkText)) {
      p.classList.add('hero-split-media-cta');
      links.forEach((a) => {
        a.classList.add('button');
        // EDS convention: <em> link = secondary (outline) button
        if (a.closest('em') && !a.closest('strong')) a.classList.add('secondary');
      });
      ctaFound = true;
    } else if (ctaFound) {
      p.classList.add('hero-split-media-fineprint');
    }
  });
}

function isPictureOnlyRow(row) {
  if (!row || !row.querySelector('picture, img')) return false;
  if (row.querySelector('h1, h2, h3, h4, h5, h6, a')) return false;
  return !row.textContent.trim();
}

/* option background-image: decorative pictures behind the whole banner */
function buildBackground(row) {
  const pictures = [...row.querySelectorAll('picture')];
  const looseImgs = [...row.querySelectorAll('img')].filter((img) => !img.closest('picture'));
  const media = [...pictures, ...looseImgs];
  const slots = deviceSlots(media.length);
  const background = document.createElement('div');
  background.className = 'hero-split-media-background';
  background.setAttribute('aria-hidden', 'true');
  media.slice(0, slots.length).forEach((el, i) => {
    let picture = el;
    if (el.tagName === 'IMG') {
      picture = document.createElement('picture');
      picture.append(el);
    }
    picture.classList.add(`hero-split-media-background-${slots[i]}`);
    picture.querySelector('img')?.setAttribute('alt', '');
    background.append(picture);
  });
  row.remove();
  return background;
}

export default function decorate(block) {
  let background;
  if (block.classList.contains('background-image') && block.children.length > 1
    && isPictureOnlyRow(block.firstElementChild)) {
    background = buildBackground(block.firstElementChild);
  }

  const cells = [...block.children].flatMap((row) => [...row.children]);
  if (!cells.length) return;

  const mediaCell = cells.find(isMediaCell);
  const contentCells = cells.filter((c) => c !== mediaCell && c.textContent.trim());

  const content = document.createElement('div');
  contentCells.forEach((c) => content.append(...c.childNodes));

  const inner = document.createElement('div');
  inner.className = 'hero-split-media-inner';
  if (mediaCell) {
    decorateMedia(mediaCell);
    inner.append(mediaCell);
  } else {
    block.classList.add('hero-split-media-no-media');
  }
  decorateContent(content);
  inner.append(content);

  if (background) {
    block.classList.add('hero-split-media-has-background');
    block.replaceChildren(background, inner);
  } else {
    block.replaceChildren(inner);
  }
}
