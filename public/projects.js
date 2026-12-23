export const categories = ['AI solution', 'AI automation', 'Mobile app', 'Website', 'CRM', 'SaaS'];

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function createProjectCard(project) {
  const card = element('article', 'project-card');
  const link = element('a', 'project-link');
  link.href = project.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', `Visit ${project.title} (opens in a new tab)`);

  const host = new URL(project.url).hostname.replace(/^www\./, '');
  const frame = element('div', 'project-frame');
  frame.setAttribute('aria-hidden', 'true');
  const chrome = element('div', 'project-chrome');
  chrome.append(element('span', 'window-lights'), element('span', 'project-domain', host));
  const visual = element('div', 'project-visual');
  const image = document.createElement('img');
  image.alt = '';
  image.loading = 'lazy';
  image.referrerPolicy = 'no-referrer';
  image.src = project.image;
  visual.append(image);
  frame.append(chrome, visual);

  const copy = element('div', 'project-copy');
  const arrow = element('span', 'project-arrow', '↗');
  arrow.setAttribute('aria-hidden', 'true');
  copy.append(
    element('span', 'project-category', project.category),
    element('h3', 'project-name', project.title),
    element('p', 'project-description', project.description),
    element('span', 'project-cta', 'Visit website'),
    arrow
  );
  link.append(frame, copy);
  card.append(link);
  return card;
}
