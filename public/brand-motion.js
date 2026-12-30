const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const pointer = matchMedia('(hover: hover) and (pointer: fine)');
const brandMotion = document.querySelector('.brand-motion');
const logoVideo = brandMotion?.querySelector('video');
// Keep the official mark visible by default. Play the existing animation only on request by hover.
if (logoVideo) {
  function restoreLogo() { logoVideo.pause(); brandMotion.classList.remove('is-playing'); }
  brandMotion.addEventListener('pointerenter', () => {
    if (reducedMotion.matches || !pointer.matches) return;
    if (!logoVideo.hasAttribute('src')) logoVideo.src = logoVideo.dataset.src;
    logoVideo.currentTime = 0;
    logoVideo.play().catch(restoreLogo);
  });
  logoVideo.addEventListener('playing', () => brandMotion.classList.add('is-playing'));
  logoVideo.addEventListener('ended', restoreLogo);
  logoVideo.addEventListener('error', restoreLogo);
  brandMotion.addEventListener('pointerleave', restoreLogo);
  reducedMotion.addEventListener('change', restoreLogo);
}
