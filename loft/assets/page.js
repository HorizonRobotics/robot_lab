const dialog = document.querySelector("#figure-dialog");
const pane = dialog.querySelector(".dialog-pane");
const zoom = document.querySelector("#zoom-button");
const detail = document.querySelector("#detail-image");

function setZoom(large) {
  pane.classList.toggle("zoomed", large);
  zoom.setAttribute("aria-pressed", String(large));
  zoom.textContent = large ? "Fit to window" : "Zoom in";
  if (!large) pane.scrollTo(0, 0);
}

for (const link of document.querySelectorAll("[data-figure]")) {
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dialog.showModal) return;
    event.preventDefault();
    const method = link.dataset.figure === "method";
    dialog.querySelector("h2").textContent = method ? "Figure 2 · LoFT architecture" : "Figure 1 · Reconstruction and benchmarks";
    detail.alt = link.closest("figure").querySelector("img").alt;
    detail.src = link.href;
    setZoom(false);
    dialog.showModal();
    document.querySelector("#close-dialog").focus();
  });
}
zoom.addEventListener("click", () => setZoom(!pane.classList.contains("zoomed")));
detail.addEventListener("click", () => setZoom(!pane.classList.contains("zoomed")));
document.querySelector("#close-dialog").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});

const navLinks = [...document.querySelectorAll("nav a")];
const anchors = navLinks.map(link => document.querySelector(link.hash));
let queued = false;
function updateNavigation() {
  const offset = document.querySelector(".site-header").offsetHeight + 32;
  let active = 0;
  anchors.forEach((section, index) => {
    if (section.getBoundingClientRect().top <= offset) active = index;
  });
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) active = anchors.length - 1;
  navLinks.forEach((link, index) => {
    if (index === active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
  queued = false;
}
function queueNavigation() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(updateNavigation);
  }
}
window.addEventListener("scroll", queueNavigation, {passive: true});
window.addEventListener("resize", queueNavigation);
window.addEventListener("load", updateNavigation);
updateNavigation();

const copyButton = document.querySelector('#copy-bibtex');
const copyLabel = copyButton.querySelector('span');
const citationCode = document.querySelector('#bibtex-code');
const copyStatus = document.querySelector('#copy-status');
let copyReset;
let copyInProgress = false;

async function copyCitation(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Local previews or browser permissions may require the legacy copy path.
  }
  const previousFocus = document.activeElement;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.readOnly = true;
  textarea.tabIndex = -1;
  textarea.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;';
  try {
    document.body.append(textarea);
    textarea.focus({preventScroll: true});
    textarea.select();
    if (!document.execCommand('copy')) throw new Error('Copy unavailable');
  } finally {
    textarea.remove();
    previousFocus?.focus({preventScroll: true});
  }
}

copyButton.addEventListener('click', async () => {
  if (copyInProgress) return;
  copyInProgress = true;
  clearTimeout(copyReset);
  copyButton.setAttribute('aria-busy', 'true');
  copyStatus.textContent = '';
  copyStatus.classList.add('visually-hidden');
  try {
    await copyCitation(citationCode.textContent);
    copyLabel.textContent = 'Copied!';
    copyStatus.textContent = 'BibTeX copied to clipboard.';
  } catch {
    copyLabel.textContent = 'Failed';
    copyStatus.textContent = 'Select the BibTeX text and copy it manually.';
    copyStatus.classList.remove('visually-hidden');
  } finally {
    copyInProgress = false;
    copyButton.removeAttribute('aria-busy');
    copyReset = setTimeout(() => { copyLabel.textContent = 'Copy'; }, 2500);
  }
});

for (const root of document.querySelectorAll('[data-loft-viewer]')) {
  const button = root.querySelector('button');
  let observer;
  async function startViewer() {
    if (button.disabled) return;
    observer?.disconnect();
    button.disabled = true;
    button.textContent = 'Loading point cloud…';
    try {
      const url = new URL(root.dataset.loftViewer, document.baseURI);
      const {mountViewer} = await import(url.href);
      mountViewer(root);
    } catch {
      button.disabled = false;
      button.textContent = 'Retry loading the viewer';
    }
  }
  button.addEventListener('click', startViewer);
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) startViewer();
    });
    observer.observe(root.closest('section') || root);
  }
}
