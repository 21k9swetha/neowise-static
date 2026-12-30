import './brand-motion.js';

const testimonialList = document.querySelector('.testimonial-list');
if (testimonialList) {
  fetch('/api/testimonials')
    .then(response => {
      if (!response.ok) throw new Error();
      return response.json();
    })
    .then(items => {
      for (const item of items) {
        const card = document.createElement('article');
        const quote = document.createElement('blockquote');
        const attribution = document.createElement('p');
        quote.textContent = item.quote;
        attribution.textContent = [item.name, item.attribution].filter(Boolean).join(' · ');
        card.append(quote, attribution);
        testimonialList.append(card);
      }
      testimonialList.hidden = items.length === 0;
    })
    .catch(() => {
      document.querySelector('#testimonials-status').textContent = 'Student quotes are temporarily unavailable.';
    });
}

const expertForm = document.querySelector('#expert-form');
if (expertForm) {
  const button = expertForm.querySelector('button');
  const status = document.querySelector('#expert-status');
  button.disabled = false;
  expertForm.addEventListener('submit', async event => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = 'Sending your inquiry…';
    try {
      const response = await fetch(expertForm.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(expertForm)))
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.received) {
        status.textContent = result?.error || 'Your inquiry could not be sent. Please try again.';
        return;
      }
      expertForm.reset();
      status.textContent = 'Thank you. Neowise received your inquiry.';
    } catch {
      status.textContent = 'Your inquiry could not be sent. Please try again.';
    } finally {
      button.disabled = false;
    }
  });
}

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

/* Keep the navigation state consistent across server-rendered public pages. */
for (const link of document.querySelectorAll('.home-nav a, #site-menu a, .footer-links a')) {
  const url = new URL(link.href, location.origin);
  if (url.origin === location.origin && !url.hash && url.pathname === location.pathname) {
    link.setAttribute('aria-current', 'page');
  }
}
matchMedia('(min-width: 1101px)').addEventListener('change', event => {
  if (event.matches && siteMenu.open) siteMenu.close();
});
