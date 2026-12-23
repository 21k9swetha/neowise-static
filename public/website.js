import './brand-motion.js';

document.querySelector('#year').textContent = new Date().getFullYear();

const siteMenu = document.querySelector('#site-menu');
const toggleMenu = document.querySelector('.site-menu-toggle');
toggleMenu.addEventListener('click', () => {
  siteMenu.showModal();
  toggleMenu.setAttribute('aria-expanded', 'true');
});
siteMenu.addEventListener('close', () => toggleMenu.setAttribute('aria-expanded', 'false'));
siteMenu.addEventListener('click', event => {
  if (event.target.closest('a') || event.clientX > siteMenu.getBoundingClientRect().right) siteMenu.close();
});
