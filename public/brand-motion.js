const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const brandMotion = document.querySelector('.brand-motion');
const logoVideo = brandMotion.querySelector('video');

logoVideo.addEventListener('playing', () => brandMotion.classList.add('is-playing'));
logoVideo.addEventListener('error', () => brandMotion.classList.remove('is-playing'));
logoVideo.addEventListener('ended', () => brandMotion.classList.remove('is-playing'));
function updateLogoMotion() {
  if (reducedMotion.matches) {
    logoVideo.pause();
    brandMotion.classList.remove('is-playing');
  } else if (!logoVideo.ended) {
    if (!logoVideo.hasAttribute('src')) logoVideo.src = logoVideo.dataset.src;
    logoVideo.play().catch(() => {});
  }
}
updateLogoMotion();
reducedMotion.addEventListener('change', updateLogoMotion);
