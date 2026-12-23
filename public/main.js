import './brand-motion.js';
import { createProjectCard } from './projects.js';

document.querySelector('#year').textContent = new Date().getFullYear();
for (const button of document.querySelectorAll('[data-detail]')) {
  button.addEventListener('click', () => document.getElementById(button.dataset.detail).showModal());
}

async function published(path) {
  try {
    const response = await fetch(path);
    if (response.ok) return await response.json();
  } catch {
    // Keep the project summaries available if the API is offline.
  }
  return [];
}

const [projects, testimonials] = await Promise.all([published('/api/projects'), published('/api/testimonials')]);
for (const project of projects) {
  const card = [...document.querySelectorAll('[data-project]')].find(node => node.dataset.project === project.title);
  if (card) {
    if (!project.image) continue;
    const image = card.querySelector('img');
    image.src = project.image;
    image.hidden = false;
  } else if (!card && project.title !== 'Software Startup') {
    document.querySelector('.ventures').append(createProjectCard(project));
  }
}
const list = document.querySelector('.testimonial-list');
for (const item of testimonials) {
  const quote = document.createElement('blockquote');
  quote.textContent = '“' + item.quote + '” — ' + [item.name, item.attribution].filter(Boolean).join(' · ');
  list.append(quote);
  list.hidden = false;
}

const projectObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('revealed');
      projectObserver.unobserve(entry.target);
    }
  }
}, { threshold: .12 });
for (const card of document.querySelectorAll('.ventures article')) projectObserver.observe(card);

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

function setupHeroSlideshow() {
  const hero = document.querySelector('.learning-visual');
  const track = hero.querySelector('.hero-slides');
  const slides = [...track.children];
  const controls = hero.querySelector('.hero-slide-controls');
  const dots = [...controls.querySelectorAll('[aria-pressed]')];
  const toggle = controls.querySelector('.hero-slide-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;
  let paused = motion.matches;
  let timer;

  function schedule() {
    clearTimeout(timer);
    if (!paused && !document.hidden) {
      timer = setTimeout(() => showSlide((active + 1) % slides.length), 5500);
    }
  }

  function showSlide(index) {
    active = index;
    track.classList.toggle('show-workspace', index === 1);
    slides.forEach((slide, i) => slide.setAttribute('aria-hidden', String(i !== index)));
    dots.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === index)));
    schedule();
  }

  function setPaused(value) {
    paused = value;
    toggle.textContent = value ? '▶' : 'Ⅱ';
    toggle.setAttribute('aria-label', value ? 'Play slideshow' : 'Pause slideshow');
    schedule();
  }

  dots.forEach((dot, i) => dot.addEventListener('click', () => showSlide(i)));
  toggle.addEventListener('click', () => setPaused(!paused));
  motion.addEventListener('change', () => setPaused(motion.matches));
  document.addEventListener('visibilitychange', schedule);
  controls.hidden = false;
  setPaused(paused);
}

setupHeroSlideshow();
