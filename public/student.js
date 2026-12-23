import './website.js';
import { createCourseWorkspace } from './student-courses.js';
import { initPlanner, renderPlanner } from './student-planner.js';

const $ = selector => document.querySelector(selector);
const phoneForm = $('#phone-form');
const otpForm = $('#otp-form');
const profileForm = $('#student-profile');
const authFeedback = $('#auth-feedback');
const portalFeedback = $('#portal-feedback');
const menuButton = $('.portal-menu-button');
const sidebar = $('#portal-sidebar');
const profileFeedback = $('#profile-feedback');
const courseViews = new Set(['mock', 'campus', 'store', 'tests']);
const pageTitles = {
  home: 'Home', classes: 'Courses', calendar: 'Calendar', mock: 'Mock interviews',
  campus: 'Campus recruitment tests', store: 'Course store', tests: 'Test series',
  materials: 'Free material', downloads: 'Offline downloads', interviews: 'Interview updates',
  jobs: 'Fresher jobs', testimonials: 'Student testimonials', profile: 'Profile',
  contact: 'Contact us', settings: 'Settings', chats: 'Chats', help: 'Help', privacy: 'Privacy policy'
};
const courseWorkspace = createCourseWorkspace($('[data-panel="learning"]'), showView, api);
const bell = $('#notification-bell');
const noticeDialog = $('#notification-dialog');
let noticeTimer;
const appAreas = {
  downloads: ['Offline Downloads', 'Find and manage downloaded lessons on the device where you saved them in the Android app.'],
  testimonials: ['Students Testimonials', 'Open the Students Testimonial section in the Android app.'],
  help: ['How to use the App', 'Open the app to access courses, free materials, tests, and messages. Use the same mobile number you registered with for the app.'],
  chats: ['Chats', 'Open the Android app to see your class messages and continue your conversations.']
};
let challenge = '';
let verifiedPhone = '';
let cooldown;

async function api(path, method = 'GET', body) {
  const options = { method };
  if (body) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }
  const response = await fetch('/api/student/' + path, options);
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error);
    error.status = response.status;
    throw error;
  }
  return data;
}

function resetAuth() {
  clearInterval(cooldown);
  challenge = '';
  verifiedPhone = '';
  phoneForm.hidden = false;
  otpForm.hidden = true;
  otpForm.reset();
  $('#demo-otp').hidden = true;
  $('#demo-otp strong').textContent = '';
  $('#auth-title').textContent = 'Student sign in';
  $('#auth-copy').textContent = 'Enter your phone number to get a one-time verification code.';
}

function showAuth(mode) {
  menuButton.hidden = true;
  sidebar.close();
  $('#student-portal').hidden = true;
  const carousel = $('.course-carousel');
  $('#preview-posters').append($('.placement-layout'));
  for (const timing of carousel.querySelectorAll('.next-class')) timing.textContent = 'Schedule to be announced';
  $('#student-preview').hidden = false;
  $('#student-auth').hidden = false;
  bell.hidden = false;
  bell.removeAttribute('aria-haspopup');
  clearInterval(noticeTimer);
  if (noticeDialog.open) noticeDialog.close();
  updateBell(0);
  resetAuth();
  const appOnly = mode === 'unavailable';
  $('#student-auth').classList.toggle('app-only', appOnly);
  phoneForm.hidden = appOnly;
  const notice = $('#mode-note');
  notice.hidden = mode !== 'demo';
  notice.textContent = 'Local demo. Generate a code below and enter it on the next screen. Demo codes appear here instead of arriving by SMS.';
  if (appOnly) {
    $('#auth-title').textContent = 'Continue in the Android app';
    $('#auth-copy').textContent = 'Use the Neowise app for courses, free material, tests, your profile and notifications. If it’s already installed, tap Open on Google Play.';
  }
  phoneForm.querySelector('button').firstChild.textContent = mode === 'demo' ? 'Generate demo OTP ' : 'Send OTP ';
  phoneForm.reset();
  $('#resend-code').textContent = mode === 'demo' ? 'Generate another code' : 'Resend code';
}

function updateProfile(student) {
  const name = student.name || 'Student';
  for (const node of document.querySelectorAll('[data-student-name]')) node.textContent = name;
  for (const field of profileForm.elements) {
    if (!field.name) continue;
    const value = student[field.name] || '';
    field.value = field.name === 'contactPhone'
      ? value.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2')
      : value;
  }
}

function requestedPage() {
  const key = location.hash.slice(1);
  return Object.hasOwn(pageTitles, key) ? key : 'home';
}

window.addEventListener('popstate', () => {
  if (!$('#student-portal').hidden) showView(requestedPage(), true, false);
});

function showView(view, focus = true, record = true) {
  const appArea = appAreas[view];
  const courseView = courseViews.has(view);
  const id = courseView ? 'learning' : appArea ? 'app' : view;
  const panel = document.querySelector(`[data-panel="${id}"]`);
  if (!panel) return;
  const hash = view === 'home' ? '' : '#' + view;
  if (record && location.hash !== hash) history.pushState(null, '', location.pathname + location.search + hash);
  const title = pageTitles[view];
  const trail = $('.page-trail');
  trail.hidden = view === 'home';
  trail.querySelector('strong').textContent = title;
  document.title = title + ' | Neowise EduTech';
  if (view === 'profile') $('[data-profile="info"]').click();
  renderPlanner(view);
  if (appArea) {
    $('#app-area-title').textContent = appArea[0];
    $('#app-area-copy').textContent = appArea[1];
  }
  for (const section of document.querySelectorAll('[data-panel]')) section.hidden = section !== panel;
  for (const control of document.querySelectorAll('nav button[data-view]')) {
    if (control.dataset.view === view) control.setAttribute('aria-current', 'page');
    else control.removeAttribute('aria-current');
  }
  sidebar.close();
  menuButton.setAttribute('aria-expanded', 'false');
  if (courseView) courseWorkspace.open(view, focus);
  else {
    courseWorkspace.leave();
    if (focus) panel.querySelector('h1').focus({ preventScroll: true });
  }
  if (focus) window.scrollTo({ top: 0, behavior: 'instant' });
}

function showPortal(student, focus = true) {
  clearInterval(cooldown);
  challenge = '';
  verifiedPhone = '';
  $('#home-posters').append($('.placement-layout'));
  $('#student-preview').hidden = true;
  $('#student-auth').hidden = true;
  initPlanner(student.phone, showView);
  updateProfile(student);
  menuButton.hidden = false;
  $('#student-portal').hidden = false;
  bell.hidden = false;
  bell.setAttribute('aria-haspopup', 'dialog');
  clearInterval(noticeTimer);
  refreshNotices();
  noticeTimer = setInterval(refreshNotices, 30_000);
  showView(requestedPage(), focus, false);
}

function updateBell(count) {
  const badge = $('#notification-count');
  badge.hidden = !count;
  badge.textContent = count > 99 ? '99+' : String(count);
  bell.setAttribute('aria-label', count ? `Notifications, ${count} unread` : 'Notifications');
}

async function refreshNotices() {
  if (bell.hidden || document.hidden) return;
  const message = $('#notification-message');
  try {
    const { items, unread } = await api('notifications');
    if (bell.hidden) return;
    updateBell(unread);
    if (!noticeDialog.open) return;
    message.textContent = items.length ? '' : 'You have no notifications yet.';
    $('#notification-list').replaceChildren(...items.map(item => {
      const entry = document.createElement('li');
      const heading = document.createElement('strong');
      heading.textContent = item.title;
      const detail = document.createElement('p');
      detail.textContent = item.body;
      const time = document.createElement('time');
      time.dateTime = new Date(item.published).toISOString();
      time.textContent = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(item.published);
      entry.append(heading, time, detail);
      return entry;
    }));
    if (unread && items.length) {
      await api('notifications', 'POST', { through: items[0].id });
      updateBell(0);
    }
  } catch (error) {
    if (noticeDialog.open) message.textContent = error.message;
  }
}

bell.addEventListener('click', () => {
  if ($('#student-portal').hidden) {
    if (mode === 'unavailable') $('#student-app-link').click();
    else $('#auth-title').focus();
    return;
  }
  $('#notification-message').textContent = 'Loading notifications…';
  $('#notification-list').replaceChildren();
  noticeDialog.showModal();
  refreshNotices();
});
document.addEventListener('visibilitychange', refreshNotices);

function startCooldown() {
  clearInterval(cooldown);
  const button = $('#resend-code');
  const until = Date.now() + 30_000;
  const update = () => {
    const remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    button.disabled = remaining > 0;
    button.textContent = remaining ? 'Resend in ' + remaining + 's' : 'Resend code';
    if (!remaining) clearInterval(cooldown);
  };
  update();
  cooldown = setInterval(update, 1000);
}

async function requestOtp(phone, button) {
  const controls = [button, $('#change-number'), otpForm.querySelector('[type=submit]')];
  for (const control of controls) control.disabled = true;
  authFeedback.textContent = '';
  let sent = false;
  try {
    const result = await api('otp', 'POST', { phone, previousChallenge: challenge });
    sent = true;
    challenge = result.challenge;
    verifiedPhone = result.phone;
    phoneForm.hidden = true;
    otpForm.hidden = false;
    otpForm.reset();
    $('#auth-title').textContent = 'Enter your OTP';
    const code = $('#demo-otp');
    code.hidden = !result.demoCode;
    code.querySelector('strong').textContent = result.demoCode || '';
    $('#auth-copy').textContent = result.demoCode
      ? 'Enter the demo code shown below.'
      : 'Enter the SMS code sent to ' + verifiedPhone + '.';
    if (!result.demoCode) startCooldown();
    $('#student-code').focus();
  } catch (error) {
    authFeedback.textContent = error.message;
  } finally {
    for (const control of controls) {
      if (control !== $('#resend-code') || !sent || mode === 'demo') control.disabled = false;
    }
  }
}

phoneForm.addEventListener('submit', event => {
  event.preventDefault();
  requestOtp(phoneForm.elements.phone.value, event.submitter);
});
$('#resend-code').addEventListener('click', event => requestOtp(verifiedPhone, event.currentTarget));
$('#change-number').addEventListener('click', () => {
  resetAuth();
  authFeedback.textContent = '';
  $('#student-phone').focus();
});
otpForm.addEventListener('submit', async event => {
  event.preventDefault();
  const controls = [event.submitter, $('#change-number')];
  for (const control of controls) control.disabled = true;
  authFeedback.textContent = '';
  try {
    const { student } = await api('verify', 'POST', {
      challenge,
      code: otpForm.elements.code.value.trim(),
      email: phoneForm.elements.email.value.trim()
    });
    phoneForm.reset();
    otpForm.reset();
    showPortal(student);
    if (!student.name) {
      portalFeedback.textContent = 'Open Profile to add your details.';
    }
  } catch (error) {
    authFeedback.textContent = error.message;
  } finally {
    for (const control of controls) control.disabled = false;
  }
});

let mode;
$('#student-signout').addEventListener('click', async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await api('signout', 'POST', {});
    courseWorkspace.reset();
    profileForm.reset();
    profileFeedback.textContent = '';
    portalFeedback.textContent = '';
    showAuth(mode);
    $('#auth-title').focus();
  } catch (error) {
    portalFeedback.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

for (const control of document.querySelectorAll('[data-view]')) {
  control.addEventListener('click', event => {
    const { view } = control.dataset;
    if (!$('#student-portal').hidden) {
      event.preventDefault();
      showView(view);
    } else if (control.tagName === 'BUTTON' && control.closest('#student-preview, .student-toolbar')) {
      if (mode === 'unavailable') {
        $('#student-app-link').click();
      } else {
        history.replaceState(null, '', location.pathname + location.search + '#' + view);
        $('#auth-title').focus();
      }
    }
  });
}
menuButton.addEventListener('click', () => {
  sidebar.showModal();
  sidebar.scrollTop = 0;
  menuButton.setAttribute('aria-expanded', 'true');
});
sidebar.addEventListener('close', () => menuButton.setAttribute('aria-expanded', 'false'));
$('.drawer-close').addEventListener('click', () => sidebar.close());
sidebar.addEventListener('click', event => {
  if (event.target === sidebar && event.clientX > sidebar.getBoundingClientRect().right) sidebar.close();
});

$('#share-instagram').addEventListener('click', async () => {
  const url = $('#student-app-link').href;
  const feedback = $('#share-feedback');
  try {
    if (navigator.share) await navigator.share({ title: 'Neowise EduTech', url });
    else {
      await navigator.clipboard.writeText(url);
      feedback.textContent = 'App link copied. Paste it into Instagram.';
    }
  } catch (error) {
    if (error.name !== 'AbortError') feedback.textContent = url;
  }
});

const materialSearch = $('#material-search');
function renderDocuments() {
  const query = materialSearch.value.trim().toLowerCase();
  const rows = [...document.querySelectorAll('.resource-list li')];
  for (const row of rows) row.hidden = !row.querySelector('strong').textContent.toLowerCase().includes(query);
  const count = rows.filter(row => !row.hidden).length;
  $('#material-count').textContent = count ? count + (count === 1 ? ' document' : ' documents') : 'No matching documents';
}
materialSearch.addEventListener('input', renderDocuments);
renderDocuments();

for (const tab of document.querySelectorAll('[data-material]')) {
  tab.addEventListener('click', () => {
    if (tab.dataset.material === 'tests') {
      showView('tests');
      return;
    }
    for (const item of document.querySelectorAll('[data-material]')) item.setAttribute('aria-pressed', String(item === tab));
    const documents = tab.dataset.material === 'documents';
    $('#documents').hidden = !documents;
    $('#native-material').hidden = documents;
    $('#native-material-copy').textContent = 'Open the Android app to access available ' + tab.dataset.material + '.';
  });
}
for (const tab of document.querySelectorAll('[data-profile]')) {
  tab.addEventListener('click', () => {
    for (const item of document.querySelectorAll('[data-profile]')) item.setAttribute('aria-pressed', String(item === tab));
    const info = tab.dataset.profile === 'info';
    profileForm.hidden = !info;
    $('#native-profile').hidden = info;
    $('#native-profile-copy').textContent = 'See your ' + tab.dataset.profile + ' in the Neowise EduTech Android app.';
  });
}
profileForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  profileFeedback.textContent = '';
  try {
    const data = new FormData(profileForm);
    const { student } = await api('profile', 'PUT', Object.fromEntries(data));
    updateProfile(student);
    profileFeedback.textContent = 'Profile saved.';
  } catch (error) {
    if (error.status === 401) {
      showAuth(mode);
      authFeedback.textContent = error.message;
      $('#auth-title').focus();
    } else {
      profileFeedback.textContent = error.message;
    }
  } finally {
    button.disabled = false;
  }
});

try {
  const session = await api('session');
  mode = session.mode;
  $('#startup').hidden = true;
  if (session.student) showPortal(session.student, false);
  else showAuth(mode);
} catch (error) {
  $('#startup').textContent = 'The student portal could not load. Refresh to try again.';
}

function setupCourseCarousel() {
  const carousel = document.querySelector('.course-carousel');
  const slides = [...carousel.querySelectorAll('.program-poster')];
  const dots = [...carousel.querySelectorAll('[aria-pressed]')];
  const toggle = carousel.querySelector('.poster-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches;
  let current = 0;
  let timer;

  function schedule() {
    clearTimeout(timer);
    const stopped = paused || document.hidden || carousel.closest('[hidden]') ||
      slides.includes(document.activeElement);
    carousel.classList.toggle('paused', Boolean(stopped));
    toggle.textContent = paused ? '▶' : 'Ⅱ';
    toggle.setAttribute('aria-label', paused ? 'Play slides' : 'Pause slides');
    if (!stopped) timer = setTimeout(() => showSlide((current + 1) % slides.length), 6000);
  }

  function showSlide(index) {
    current = index;
    slides.forEach((slide, i) => {
      slide.inert = i !== index;
      dots[i].setAttribute('aria-pressed', String(i === index));
    });
    schedule();
  }

  dots.forEach((dot, i) => dot.addEventListener('click', () => showSlide(i)));
  toggle.addEventListener('click', () => {
    paused = !paused;
    schedule();
  });
  motion.addEventListener('change', () => {
    paused = motion.matches;
    schedule();
  });
  carousel.addEventListener('focusin', schedule);
  carousel.addEventListener('focusout', () => queueMicrotask(schedule));
  document.addEventListener('visibilitychange', schedule);
  const observer = new MutationObserver(schedule);
  for (const node of [document.querySelector('[data-panel="home"]'), document.querySelector('#student-portal'), document.querySelector('#student-preview')]) {
    observer.observe(node, { attributes: true, attributeFilter: ['hidden'] });
  }
  showSlide(0);
}

setupCourseCarousel();
