const DAY = 86400000;
const IST = 330 * 60000;
const today = () => Math.floor((Date.now() + IST) / DAY) * DAY - IST;
const date = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata',weekday:'short',day:'numeric',month:'short'});
const time = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit',hour12:true});
const panel = view => document.querySelector(`[data-panel="${view}"]`);
const types = ['Technical','HR','Project Viva'];
const programs = { mock:'Mock Interviews', campus:'Campus Recruitment Written Tests' };
// Enter confirmed sessions as { program, title, start, end } with epoch milliseconds.
const classes = [];
// Publish only checked records with section, id, company, role, eligibility, kind,
// deadline, city, source, checked and the original HTTPS applicationUrl.
const listings = [];
let prefix, navigate, weekStart, filter;
const temporary = new Map();
function read(key) {
  if (temporary.has(prefix + key)) return temporary.get(prefix + key);
  try { return localStorage.getItem(prefix + key); } catch { return null; }
}
function save(key, value) {
  try {
    localStorage.setItem(prefix + key, value);
    temporary.delete(prefix + key);
  } catch {
    temporary.set(prefix + key, value);
    document.querySelector('#portal-feedback').textContent = 'Storage unavailable. Changes last until reload.';
  }
}
function booking() {
  const raw = read('mock');
  if (!raw) return null;
  try {
    const record = JSON.parse(raw);
    const start = typeof record === 'number' ? record : record.start;
    const type = types.includes(record.type) ? record.type : 'Mock Interview';
    if (Number.isSafeInteger(start) && start + 1800000 > Date.now() && start < today() + 15 * DAY) {
      return {start,end:start + 1800000,title:`${type} · Demo`,program:'mock',demo:true};
    }
  } catch { return null; }
  return null;
}
function events() {
  return [...classes,booking()].filter(item => item && item.end > Date.now()).sort((a,b) => a.start - b.start);
}
function timing(item) {
  return `${date.format(item.start)} · ${time.format(item.start)} – ${time.format(item.end)} IST`;
}
function nextClass(key) {
  const lesson = events().find(item => !item.demo && item.program === key);
  return lesson ? 'Next class · ' + timing(lesson) : 'Schedule to be announced';
}
function eventRow(item) {
  return `<button type="button" class="agenda-row" data-go="${item.program}"><span><strong>${item.title}</strong>
    <small>${timing(item)}</small></span><span>${item.demo ? 'Manage' : 'Course'} ›</span></button>`;
}
function dashboard() {
  const rows = events();
  const next = rows.find(item => !item.demo);
  const upcoming = document.querySelector('#upcoming');
  const entries = rows.filter(item => item === next || item.demo);
  upcoming.hidden = false;
  upcoming.innerHTML = `<div class="planner-actions"><strong>Upcoming</strong>
    <button class="button student-outline" data-go="calendar">Calendar</button></div>
    ${entries.length ? entries.map(eventRow).join('') : '<p class="schedule-empty">No confirmed upcoming classes or interviews. Open Calendar to check schedules.</p>'}`;
  for (const key of Object.keys(programs)) {
    const caption = panel('home').querySelector(`[data-view="${key}"] .poster-caption > span`);
    let info = caption.querySelector('.next-class');
    if (!info) {
      info = document.createElement('small');
      info.className = 'next-class';
      caption.append(info);
    }
    info.textContent = nextClass(key);
  }
}
function classSchedule(key = 'campus') {
  return `<p>${nextClass(key)}</p><button class="button student-outline" data-go="calendar">View Calendar</button>`;
}
function showClasses() {
  panel('classes').innerHTML = `<h1 tabindex="-1">Classes</h1><p>Class times are shown in IST.</p>
    ${Object.entries(programs).map(([key,title]) => `<section class="course-box"><h2>${title}</h2>
      ${classSchedule(key)} <button class="button student-primary" data-go="${key}">Open course</button></section>`).join('')}`;
}
function monday(ms) {
  const day = Math.floor((ms + IST) / DAY) * DAY - IST;
  return day - ((new Date(day + IST).getUTCDay() + 6) % 7) * DAY;
}
function calendar() {
  const rows = events().filter(item => item.start >= weekStart && item.start < weekStart + 7 * DAY &&
    (filter === 'All' || (item.demo ? 'Mock Interviews' : 'Classes') === filter));
  const days = Array.from({length:7},(_,i) => {
    const start = weekStart + i * DAY;
    const items = rows.filter(item => item.start >= start && item.start < start + DAY);
    return `<section class="week-day ${items.length ? '' : 'no-events'}"><strong>${date.format(start)}</strong>${items.map(eventRow).join('')}</section>`;
  });
  panel('calendar').innerHTML = `<h1 tabindex="-1">Calendar</h1><p>Upcoming events · IST</p>
    <div class="planner-actions"><button class="button student-outline" data-week="-1">Previous</button>
    <strong>${date.format(weekStart)} – ${date.format(weekStart + 6 * DAY)}, ${new Date(weekStart+6*DAY+IST).getUTCFullYear()}</strong>
    <button class="button student-outline" data-week="1">Next</button></div>
    <div class="subnav">${['All','Classes','Mock Interviews'].map(name => `<button data-filter="${name}" aria-pressed="${name===filter}">${name}</button>`).join('')}</div>
    <div class="week-grid">${days.join('')}</div>
    ${rows.length ? '' : '<p>No upcoming events for this selection.</p>'}
    <div class="planner-actions"><button class="button student-outline" data-go="classes">Classes</button>
    <button class="button student-outline" data-go="mock">Mock Interviews ›</button></div>`;
}
function slots() {
  const options = [];
  for (let i = 1; i <= 14; i++) {
    for (const hour of [11,16]) {
      const start = today() + i * DAY + hour * 3600000;
      const end = start + 1800000;
      if (!events().some(item => start < item.end && item.start < end)) options.push({start,end});
    }
  }
  return options;
}
function mockPicker() {
  const current = booking();
  return `<section class="course-box mock-picker" data-original="${current?.start || 0}"><h2>Mock Interview</h2>
    <p>Demo only · Saved in this browser. No interviewer is reserved.</p>
    <p role="status">${current ? current.title + ' · ' + timing(current) : ''}</p>
    <label>Interview type<select required name="round"><option value="">Select a type</option>${types.map(type => `<option>${type}</option>`).join('')}</select></label>
    <label>Available slot (IST)<select required name="slot" disabled><option value="">Choose an interview type first</option></select></label>
    <div class="planner-actions"><button class="button student-primary" data-book disabled>${current ? 'Confirm reschedule' : 'Confirm demo slot'}</button>
    ${current ? '<button class="button student-outline" data-cancel>Cancel demo</button>' : ''}
    <button class="button student-outline" data-go="calendar">View Calendar</button></div></section>`;
}
function chooseSlot(event) {
  const picker = event.target.closest('.mock-picker');
  if (!picker) return;
  const slot = picker.querySelector('[name=slot]');
  if (event.target.name === 'round') {
    const available = slots();
    slot.disabled = !event.target.value || !available.length;
    slot.innerHTML = `<option value="">${available.length ? 'Select date and time' : 'No available slots'}</option>` +
      available.map(item => `<option value="${item.start}">${timing(item)}</option>`).join('');
  }
  picker.querySelector('[data-book]').disabled = !slot.value;
}
function updateMock(button) {
  const picker = button.closest('.mock-picker');
  const start = Number(picker.querySelector('[name=slot]').value);
  const type = picker.querySelector('[name=round]').value;
  const cancel = button.hasAttribute('data-cancel');
  const changed = Number(picker.dataset.original) !== (booking()?.start || 0);
  const conflict = !cancel && (!types.includes(type) || !slots().some(item => item.start === start));
  if (!changed && !conflict) save('mock',cancel ? '' : JSON.stringify({start,type}));
  dashboard();
  picker.outerHTML = mockPicker();
  const status = document.querySelector('.mock-picker [role=status]');
  if (changed || conflict) status.textContent += ' Schedule changed. Please select again.';
  else if (cancel) status.textContent = 'Demo slot cancelled.';
  document.querySelector('.mock-picker [name=round]').focus();
}
function careers(view) {
  const root = panel(view);
  const items = listings.filter(item => item.section === view && item.verified === true && item.checked && item.source && /^https:\/\//.test(item.applicationUrl));
  root.innerHTML = `<p class="student-kicker">Careers</p><h1 tabindex="-1">${view === 'jobs' ? 'Fresher Jobs' : 'Interview Updates'}</h1>
    <p>Saved listings are kept in this browser.</p>
    <div class="career-filters"><input type="search" aria-label="Role, location or company" placeholder="Role, location or company">
    <select aria-label="Role type"><option value="">All roles</option><option>Fresher</option><option>Internship</option></select>
    <label><input type="checkbox"> Saved only</label></div><div class="career-results" aria-live="polite"></div>`;
  const search = root.querySelector('input');
  const kind = root.querySelector('select');
  const saved = root.querySelector('[type=checkbox]');
  const results = root.querySelector('.career-results');
  function filterListings() {
    const matches = items.filter(item => (!kind.value || item.kind === kind.value) &&
      (!saved.checked || read(item.id) === '1') &&
      `${item.role} ${item.company} ${item.city}`.toLowerCase().includes(search.value.trim().toLowerCase()));
    results.innerHTML = matches.map(item => {
      const selected = read(item.id) === '1';
      return `<article><small>Verified · ${item.company} · ${item.kind} · ${item.city || 'Location pending'}</small>
        <h2>${item.role}</h2><p>Eligibility · ${item.eligibility || 'To be announced'}<br>Deadline · ${item.deadline || 'Not announced'}</p>
        <p>Source · ${item.source} · Last checked ${item.checked}</p>
        <div class="planner-actions"><a class="button student-primary" target="_blank" rel="noopener noreferrer">Apply on source ↗</a>
        <button class="button student-outline" data-save="${item.id}" aria-pressed="${selected}">${selected ? 'Unsave' : 'Save'}</button></div></article>`;
    }).join('') || `<p>${items.length ? 'No matches. Try another filter.' : view === 'jobs' ? 'No verified openings yet.' : 'No verified interview updates yet.'}</p>`;
    results.querySelectorAll('a').forEach((link,i) => { link.href = matches[i].applicationUrl; });
  }
  root.oninput = filterListings;
  results.onclick = event => {
    const button = event.target.closest('[data-save]');
    if (!button) return;
    const id = button.dataset.save;
    save(id,read(id) === '1' ? '0' : '1');
    filterListings();
    (results.querySelector(`[data-save="${id}"]`) || saved).focus();
  };
  filterListings();
}
function renderPlanner(view) {
  if (view === 'home') dashboard();
  if (view === 'classes') showClasses();
  if (view === 'calendar') {
    weekStart = monday(booking()?.start || Date.now());
    filter = 'All';
    calendar();
  }
  if (view === 'jobs' || view === 'interviews') careers(view);
}
function handleClick(event) {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.go) navigate(button.dataset.go);
  if (button.dataset.week || button.dataset.filter) {
    if (button.dataset.week) weekStart += Number(button.dataset.week) * 7 * DAY;
    if (button.dataset.filter) filter = button.dataset.filter;
    calendar();
    panel('calendar').querySelector(button.dataset.week ? 'h1' : `[data-filter="${filter}"]`).focus();
  }
  if (button.matches('[data-book],[data-cancel]')) updateMock(button);
}
function initPlanner(phone, showView) {
  prefix = `neowise.demo.${phone}.`;
  navigate = showView;
  const portal = document.querySelector('#student-portal');
  portal.addEventListener('click',handleClick);
  portal.addEventListener('change',chooseSlot);
  for (const view of ['calendar','classes','jobs','interviews']) panel(view).replaceChildren();
}
export { initPlanner, renderPlanner, mockPicker, classSchedule };
