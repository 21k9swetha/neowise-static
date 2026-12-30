const playUrl = 'https://play.google.com/store/apps/details?id=co.amy.bsxdl';
import { mockPicker, classSchedule } from './student-planner.js';
const courseTabs = ['Overview', 'Content', 'Saved Questions'];
const mockLessons = {
  intro: ['video', '1. Introduction to IGP', '32:34', 'lesson-intro'],
  elitmus: ['video', '2. Elitmus Preparation Strategy', '39:30', 'lesson-elitmus']
};
const purchaseStates = [
  'Others', 'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam',
  'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka',
  'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'
];
const campusTests = Array.from({ length: 10 }, (_, index) => [
  'test', `Full Length Test ${index + 1}`, index < 2 ? 'Attempts allowed: 2' : '', String(index + 1)
]);
const campusGuide = ['pdf', 'CRWT.pdf'];
const courses = {
  mock: {
    title: 'IGP (Mock Interviews)', short: 'Mock Interviews', subtitle: 'Technical, managerial and HR practice',
    image: '/assets/mock-interviews-poster.png', poster: 'mock-poster',
    price: '₹5,269', original: '₹10,270', offers: '',
    about: 'Prepare with ten mock interviews across technical, managerial and HR rounds. Practise with different panels and get one-to-one feedback.',
    preview: [
      mockLessons.intro,
      ['pdf', 'SQL IQ.pdf'],
      mockLessons.elitmus
    ],
    content: [
      ['image', 'MOCK IMTERVIEWS.png', 'Locked course material'],
      ['pdf', 'SQL IQ.pdf'],
      ['pdf', 'Python IQ.pdf'],
      ['folder', 'Content Videos', '11 videos · Free content', 'videos']
    ]
  },
  campus: {
    title: 'Campus Recruitment Written Tests', short: 'Campus Recruitment Written Tests', subtitle: 'Aptitude, reasoning and English',
    image: '/assets/campus-recruitment-poster.png', poster: 'campus-poster',
    price: '₹2,121', original: '₹7,120',
    offers: '<div class="course-offer"><strong>NEO50</strong><span>50% off up to ₹1,000 in the reference. Check eligibility in the app.</span></div>',
    about: 'Prepare for graduate recruitment written exams with timed practice in aptitude, reasoning and English. The course helps students prepare for hiring assessments such as those conducted by TCS, Cognizant, Infosys, Wipro and Accenture.',
    preview: [...campusTests.slice(0, 2), campusGuide],
    content: [
      ['folder', 'Full Length Tests', '10 tests · 9 marked free in the reference', 'tests'],
      ['folder', 'Test 01 Explanation', 'One free video', 'explanation'],
      campusGuide
    ]
  }
};
const sampleQuestions = [
  {
    text: 'A, B and C hire a taxi for ₹2,400. They use it for 6, 8 and 10 hours respectively. If they split the cost in proportion to usage, how much does C pay?',
    options: ['₹800', '₹1,000', '₹1,200', '₹600'], answer: 1,
    solution: 'C used 10 of the total 24 hours, so C pays 10 ÷ 24 × ₹2,400 = ₹1,000.'
  },
  {
    text: 'A and B invest in the ratio 8:7 and divide profits in the ratio 20:21. If B invested for 12 months, how long did A invest?',
    options: ['6 months', '8 months', '10 months', '12 months'], answer: 2,
    solution: 'Profit is proportional to investment multiplied by time. Set 8t ÷ (7 × 12) = 20 ÷ 21 and solve for t = 10 months.'
  }
];

const icons = { pdf: 'PDF', video: '▶', folder: '▤', test: 'A', image: '▧' };
const locationPin = '<svg class="purchase-pin" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 2a7 7 0 0 0-7 7c0 5 7 12 7 12s7-7 7-12a7 7 0 0 0-7-7Zm0 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z"/></svg>';
const appLink = (label, className = 'button student-outline') =>
  `<a class="${className}" href="${playUrl}">${label} <span aria-hidden="true">↗</span></a>`;
const action = (key, label, className = 'button student-outline') =>
  `<button class="${className}" type="button" data-course-action="${key}">${label}</button>`;

function poster(course) {
  return `<span class="poster-art ${course.poster}"><img alt="" width="610" height="1356" src="${course.image}"></span>`;
}

function materialList(rows) {
  return `<ul class="course-material-list">${rows.map(([kind, title, note, target]) => {
    const label = kind === 'test' ? 'Attempt' : kind === 'video' ? 'Watch' : 'View';
    const destination = target ? action(target, label + '<span class="screen-reader-text"> ' + title + '</span>', kind === 'test' ? 'button course-attempt' : 'button student-outline')
      : appLink(kind === 'image' ? '<span aria-hidden="true">🔒</span><span class="screen-reader-text">Find locked file in Android app: ' + title + '</span>'
        : 'Find in Android app<span class="screen-reader-text">: ' + title + '</span>', 'student-text-link');
    return `<li data-searchable><span class="resource-symbol resource-${kind}" aria-hidden="true">${icons[kind]}</span>
      <div><strong>${title}</strong>${note ? '<small>' + note + '</small>' : ''}</div>${destination}</li>`;
  }).join('')}</ul>`;
}

function pricing(course, purchaseState) {
  return `<section class="course-box" aria-labelledby="pricing-title">
    <h2 id="pricing-title">Pricing details</h2>
    <dl class="course-pricing"><div><dt>You pay in the app reference</dt><dd><del>${course.original}</del> <strong>${course.price}</strong></dd></div></dl>
    ${course.offers ? '<h3>Available Offers</h3>' + course.offers : ''}
    ${course === courses.mock ? `<section class="mock-instalments"><h3>Pay in Instalments</h3><p>Check available plans in the Android app.</p>${appLink('View instalment options', 'student-text-link')}</section>` : ''}
    ${action('select-state', `${locationPin}<span data-purchase-label>Purchasing in ${purchaseState}</span><span class="purchase-chevron" aria-hidden="true">›</span>`, 'purchase-location')}
    <p class="course-muted">Confirm the current total and any coupon or tax at checkout in the Neowise Android app.</p>
  </section>`;
}

function campusFacts() {
  return `<dl class="campus-facts">
    <div><dt>2 Year Validity</dt><dd>Access the course for two full years.</dd></div>
    <div><dt>${action('Content', '12 Learning Materials <span aria-hidden="true">›</span>', 'campus-material-link')}</dt><dd>1 file, 1 video lecture, 10 tests</dd></div>
  </dl>`;
}

function liveClasses() {
  return `<section class="course-box campus-live"><h2>What else you will get?</h2>
    <div><span class="resource-symbol resource-video" aria-hidden="true">▶</span>
      <div><strong>Classes</strong>${classSchedule()}</div>
    </div>
  </section>`;
}

function freeContent(course) {
  return `<section class="course-box"><div class="course-heading-row"><h2>Free Content</h2>${action('Content', 'View Full Syllabus')}</div>
    ${materialList(course.preview)}${action('free', 'View All Free Content', 'button student-outline all-free-content')}
  </section>`;
}

function courseSupport() {
  return '<section class="course-box campus-support"><div><h2>Facing any difficulties?</h2><a href="tel:+917995351695">Talk to us <span aria-hidden="true">›</span></a></div></section>';
}

function campusBanner() {
  const art = document.querySelector('#campus-banner').innerHTML;
  return '<div class="banner-wrap"><button type="button" class="detail-banner campus-banner" data-course-action="Content">' + art + '</button></div>';
}

function mockOverview(course, purchaseState) {
  return `<div class="mock-overview">
    ${mockPicker()}
    <section class="course-box"><h2>${course.title}</h2>
      <div class="mock-media-tabs" aria-label="Course materials">
        ${action('free', 'Free Content')}${action('Content', 'PDFs')}${action('videos', 'Videos')}
      </div>
      <div class="campus-preview-grid">${poster(course)}
        ${action('lesson-intro', '<span class="resource-symbol resource-video" aria-hidden="true">▶</span><strong>' + mockLessons.intro[1] + '</strong><small>' + mockLessons.intro[2] + '</small>', 'campus-pdf-preview mock-lesson-preview')}
      </div>
    </section>
    <section class="course-box"><h2>About This Course</h2><p>${course.about}</p>
      <dl class="campus-facts">
        <div><dt>1 Year Validity</dt><dd>Access the course for one full year.</dd></div>
        <div><dt>${action('Content', '14 Learning Materials <span aria-hidden="true">›</span>', 'campus-material-link')}</dt><dd>3 files, 11 video lectures</dd></div>
      </dl>
    </section>
    ${freeContent(course)}${courseSupport()}${pricing(course, purchaseState)}
  </div>`;
}

function campusOverview(course, purchaseState) {
  return `<div class="campus-overview">
    ${campusBanner()}
    <section class="course-box campus-offers"><h2>Available Offers</h2>${course.offers}</section>
    <section class="course-box campus-about"><h2>About This Course</h2><p>${course.about}</p>
      <details><summary>Read More</summary><p>The first full-length test covers aptitude, reasoning and English with 20 questions per topic. Use the free tests below to practise.</p></details>
      ${campusFacts()}
    </section>
    ${liveClasses()} ${freeContent(course)}
    ${courseSupport()}
    ${pricing(course, purchaseState)}
  </div>`;
}

function stateDialog(selected) {
  return `<dialog class="student-dialog purchase-state-dialog" aria-labelledby="select-state-title">
    <header class="student-dialog-header"><h2 id="select-state-title">Select State</h2>
      <form method="dialog"><button class="dialog-close" aria-label="Close state selection" autofocus>×</button></form></header>
    <form class="state-form">
      <div class="student-dialog-body"><p>Choose a state or union territory for the GST invoice at checkout.</p>
        <fieldset class="state-options"><legend>All States/Union Territories</legend>
        ${purchaseStates.map(state => `<label>${state}<input type="radio" name="purchase-state" value="${state}" ${selected === state ? 'checked' : ''}></label>`).join('')}
        </fieldset>
      </div>
      <footer><p>Confirm your selection again in the Android app.</p>
        <a class="button course-attempt" data-course-action="proceed-payment" href="${playUrl}" target="_blank" rel="noopener">Proceed to Payment <span aria-hidden="true">↗</span></a></footer>
    </form>
  </dialog>`;
}

export function createCourseWorkspace(root, showMainView, api) {
  let courseKey = 'campus';
  let tab = 'Overview';
  let page = 'course';
  let test = 1;
  let returnPage = 'tests';
  let formerTab = 'Overview';
  let question = 0;
  let answers = [];
  let marked = new Set();
  let saved = new Set();
  let report = null;
  let purchaseState = 'Delhi';
  let lessonKey = 'intro';
  let lessonReturn = 'course';

  function reset() {
    tab = 'Overview';
    answers = [];
    marked = new Set();
    saved = new Set();
    report = null;
    purchaseState = 'Delhi';
  }

  function coursePage(course) {
    const tabs = `<div class="subnav" aria-label="Course sections">${courseTabs.map(title =>
      `<button type="button" data-course-action="${title}" aria-pressed="${tab === title}">${title}</button>`).join('')}</div>`;
    let body;
    if (tab === 'Overview' && course === courses.campus) {
      body = campusOverview(course, purchaseState);
    } else if (tab === 'Overview') {
      body = mockOverview(course, purchaseState);
    } else if (tab === 'Content') {
      body = `<section class="course-box">
        <label class="resource-search">Search content<input type="search" data-course-search placeholder="Search study materials"></label>
        <h2>${courseKey === 'mock' ? '14' : '12'} Study Materials</h2>
        ${materialList(course.content)}<p class="course-empty" data-course-empty hidden>No matching materials.</p>
      </section>${course === courses.campus ? pricing(course, purchaseState) : ''}`;
    } else {
      body = `<section class="course-box"><h2>Saved Questions</h2>${
        courseKey === 'campus' && saved.size
          ? `<ol class="course-saved">${[...saved].map(index => `<li>${sampleQuestions[index].text}</li>`).join('')}</ol>`
          : '<p>No questions saved on this visit.</p>'}
        <p class="course-muted">Your saved questions from the full courses are available in the Android app.</p>
        ${appLink('Find in Android app')}
      </section>`;
    }
    return tabs + body;
  }

  function testInstructions() {
    const first = test === 1;
    return `<section class="course-box"><h2>General Instructions</h2>
      ${first ? '<ul class="course-tags"><li>60 questions</li><li>90 minutes</li><li>60 marks</li></ul>' : ''}
      <ul class="instructions-list"><li>The app shows the remaining time during an official attempt.</li>
        <li>Use the question numbers to move within a section.</li><li>Mark questions for review and revisit them before submitting.</li>
        ${first ? '<li>Test 1 covers aptitude, reasoning and English, with 20 questions per topic.</li>' : ''}
      </ul>${appLink('Continue to the official test in the Android app', 'button student-primary')}
    </section>
    <section class="course-box"><h2>Practice on the web</h2>
      <p>Try two sample questions from the reference, then view your score and solutions.</p>
      <label class="sample-agreement"><input type="checkbox" id="read-instructions"> I have read the instructions.</label>
      ${action('start-sample', 'Start two-question sample', 'button student-outline')}
    </section>`;
  }

  function samplePage() {
    const current = sampleQuestions[question];
    const radio = current.options.map((option, index) =>
      `<label class="sample-option"><input type="radio" name="sample-answer" value="${index}" ${answers[question] === index ? 'checked' : ''}> ${option}</label>`
    ).join('');
    return `<section class="course-box">
      <div class="course-heading-row"><h2>Question ${question + 1} of ${sampleQuestions.length}</h2>
      ${action('review-mark', marked.has(question) ? 'Remove review mark' : 'Mark for review')}</div>
      <div class="subnav question-jump" aria-label="Question numbers">${sampleQuestions.map((_, index) =>
        `<button type="button" data-course-action="question-${index}" aria-pressed="${question === index}">${index + 1}${marked.has(index) ? ' · review' : ''}</button>`).join('')}</div>
      <fieldset class="sample-options"><legend>${current.text}</legend>${radio}</fieldset>
      <div class="learning-shortcuts">${question > 0 ? action('previous', 'Previous') : ''}
        ${question < sampleQuestions.length - 1 ? action('next', 'Next') : action('finish', 'Submit sample', 'button student-primary')}</div>
    </section>`;
  }

  function reportPage() {
    return `<section class="course-box"><h2>Sample score</h2>
      <p class="report-score"><strong>${report.correct}</strong> / ${sampleQuestions.length}</p>
      <dl class="report-grid"><div><dt>Accuracy</dt><dd>${report.accuracy}%</dd></div>
        <div><dt>Correct</dt><dd>${report.correct}</dd></div><div><dt>Incorrect</dt><dd>${report.incorrect}</dd></div>
        <div><dt>Unattempted</dt><dd>${report.unanswered}</dd></div></dl>
      <div class="learning-shortcuts">${action('solutions', 'View solutions', 'button student-primary')}
        ${action('instructions', 'Return to instructions')}</div>
    </section>`;
  }

  function solutionPage() {
    const current = sampleQuestions[question];
    const yourAnswer = answers[question] === undefined ? 'Unanswered' : current.options[answers[question]];
    return `<section class="course-box"><div class="course-heading-row"><h2>Question ${question + 1} of ${sampleQuestions.length}</h2>
      ${action('bookmark', saved.has(question) ? 'Remove saved question' : 'Save question')}</div>
      <p>${current.text}</p><dl class="report-grid"><div><dt>Your answer</dt><dd>${yourAnswer}</dd></div>
        <div><dt>Correct answer</dt><dd>${current.options[current.answer]}</dd></div></dl>
      <p class="solution-note">${current.solution}</p>
      <div class="learning-shortcuts">${question > 0 ? action('previous', 'Previous') : ''}
        ${question < sampleQuestions.length - 1 ? action('next', 'Next') : ''}${action('report', 'Back to sample report')}</div>
    </section>`;
  }

  async function loadLesson(key, container) {
    const status = container.querySelector('p[role="status"]');
    try {
      const sources = await api('mock-videos');
      if (!container.isConnected) return;
      if (!sources[key]) {
        status.textContent = 'This lesson is available through the Android app.';
        return;
      }
      const player = document.createElement('video');
      player.controls = true;
      player.playsInline = true;
      player.preload = 'metadata';
      player.setAttribute('aria-label', mockLessons[key][1]);
      player.addEventListener('error', () => {
        status.hidden = false;
        status.textContent = 'The video could not load. Open the lesson in the Android app.';
      });
      player.src = sources[key];
      container.prepend(player);
      status.hidden = true;
      if (!root.hidden) player.play().catch(() => {});
    } catch {
      status.textContent = 'Video availability could not be checked. Open the lesson in the Android app.';
    }
  }

  function render(focus = true) {
    const course = courses[courseKey];
    let title = course.title;
    let back = 'home';
    let body;
    if (page === 'course') {
      body = coursePage(course);
    } else if (page === 'store') {
      title = 'Courses';
      body = `<label class="resource-search">Search courses<input type="search" data-course-search placeholder="Search by course name"></label>
        <div class="course-catalog">${Object.entries(courses).map(([key, item]) =>
          `<button class="catalog-row" type="button" data-course-action="${key}" data-searchable>
            ${poster(item)} <span><strong>${item.short}</strong><small>${item.subtitle}</small></span><span aria-hidden="true">↗</span></button>`).join('')}</div>
        <p class="course-empty" data-course-empty hidden>No matching courses.</p>`;
    } else if (page === 'lesson') {
      title = mockLessons[lessonKey][1];
      back = lessonReturn;
      body = `<section class="course-box mock-video-player"><p role="status">Checking video availability…</p>
        ${appLink('Open lesson in Android app', 'button course-attempt')}</section>`;
    } else if (['free', 'tests', 'explanation', 'videos'].includes(page)) {
      back = 'course';
      if (page === 'free') {
        title = 'All Free Content';
        const rows = courseKey === 'mock'
          ? [...course.preview, ['pdf', 'Python IQ.pdf'], ['folder', 'Content Videos', '11 videos · Free content', 'videos']]
          : [...course.preview, ...campusTests.slice(2), ['video', 'Test 01 Explanation']];
        body = materialList(rows);
        if (courseKey === 'campus') body += '<p class="course-muted">All 10 tests are listed here. Check free access and attempt limits in the Android app.</p>' + action('tests', 'View full test series');
      } else if (page === 'tests') {
        title = 'Full Length Test Series';
        body = `<section class="course-box"><h2>About This Course</h2><p>${course.about}</p>${campusFacts()}</section>${liveClasses()}
          <p class="course-muted">Choose Attempt to see the instructions. Official attempts and scores are available in the Android app.</p>
          ${materialList(campusTests)}${pricing(course, purchaseState)}`;
      } else if (page === 'videos') {
        title = 'Content Videos';
        body = `<p class="course-muted">11 free videos in the course. Open the Android app for the complete video collection.</p>
          ${materialList(Object.values(mockLessons))}${appLink('Open full video collection in Android app')}`;
      } else {
        title = 'Test 01 Explanation';
        body = materialList([['video', 'Test 01 Explanation']]);
      }
    } else {
      const pages = {
        instructions: [`Full Length Test ${test}`, returnPage, testInstructions],
        sample: ['Two-question sample', 'instructions', samplePage],
        report: ['Sample report', 'instructions', reportPage],
        solutions: ['Sample solutions', 'report', solutionPage]
      };
      [title, back] = pages[page];
      body = pages[page][2]();
    }
    const purchase = ['course', 'free', 'tests', 'explanation', 'videos'].includes(page)
      ? `<div class="course-purchase${course === courses.mock ? ' mock-purchase' : ''}"><div><small>Reference price</small><strong>${course.price}</strong>
           ${course === courses.mock ? `<del>${course.original}</del>` : ''}</div>
           ${appLink(course === courses.mock ? 'Buy now<span class="screen-reader-text"> in the Android app</span>' : 'Buy in the Android app', 'button student-primary')}</div>`
      : '';
    root.innerHTML = `<header class="course-header">${back === 'home' ? '' : action('back-' + back, '← Back', 'course-back')}
      <h1 tabindex="-1">${title}</h1></header>${body}${purchase}
    ${page === 'course' || (courseKey === 'campus' && page === 'tests') ? stateDialog(purchaseState) : ''}`;
    const start = root.querySelector('[data-course-action="start-sample"]');
    if (start) start.disabled = true;
    if (focus) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      root.querySelector('h1').focus({ preventScroll: true });
    }
    if (page === 'lesson') loadLesson(lessonKey, root.querySelector('.mock-video-player'));
  }

  function open(view, focus = true) {
    if (view === 'store') {
      page = 'store';
    } else if (view === 'tests') {
      courseKey = 'campus';
      formerTab = 'Content';
      page = 'tests';
    } else {
      courseKey = view;
      tab = 'Overview';
      formerTab = tab;
      page = 'course';
    }
    render(focus);
  }

  root.addEventListener('input', event => {
    const search = event.target;
    if (!search.matches('[data-course-search]')) return;
    const query = search.value.trim().toLowerCase();
    const rows = [...root.querySelectorAll('[data-searchable]')];
    for (const row of rows) row.hidden = !row.textContent.toLowerCase().includes(query);
    root.querySelector('[data-course-empty]').hidden = rows.some(row => !row.hidden);
  });
  root.addEventListener('change', event => {
    const field = event.target;
    if (field.id === 'read-instructions') root.querySelector('[data-course-action="start-sample"]').disabled = !field.checked;
    if (field.name === 'sample-answer') answers[question] = Number(field.value);
  });

  root.addEventListener('click', event => {
    const button = event.target.closest('[data-course-action]');
    if (!button) return;
    const key = button.dataset.courseAction;
    if (key === 'select-state') {
      const dialog = root.querySelector('.purchase-state-dialog');
      dialog.querySelectorAll('input').forEach(input => { input.checked = input.value === purchaseState; });
      dialog.showModal();
      return;
    }
    if (key === 'proceed-payment') {
      const dialog = button.closest('dialog');
      purchaseState = dialog.querySelector('input:checked').value;
      root.querySelector('[data-purchase-label]').textContent = 'Purchasing in ' + purchaseState;
      dialog.close();
      return;
    }
    if (key === 'back-home') {
      showMainView('home');
      return;
    }
    if (Object.hasOwn(courses, key)) {
      showMainView(key);
      return;
    }
    if (courseTabs.includes(key)) {
      tab = key;
      page = 'course';
      render(false);
      [...root.querySelectorAll('.subnav button')].find(item => item.dataset.courseAction === key).focus();
      return;
    }
    if (key.startsWith('back-')) {
      page = key.slice(5);
      if (page === 'course') tab = formerTab;
    } else if (['free', 'tests', 'explanation', 'videos'].includes(key)) {
      if (page === 'course') formerTab = tab;
      page = key;
    } else if (key.startsWith('lesson-') && Object.hasOwn(mockLessons, key.slice(7))) {
      if (page === 'course') formerTab = tab;
      lessonReturn = page;
      lessonKey = key.slice(7);
      page = 'lesson';
    } else if (/^(?:[1-9]|10)$/.test(key)) {
      if (page === 'course') formerTab = tab;
      returnPage = page;
      test = Number(key);
      page = 'instructions';
    } else if (key === 'start-sample') {
      question = 0;
      answers = [];
      marked = new Set();
      page = 'sample';
    } else if (key === 'review-mark' || key === 'bookmark') {
      const set = key === 'review-mark' ? marked : saved;
      if (set.has(question)) set.delete(question);
      else set.add(question);
      render(false);
      root.querySelector(`[data-course-action="${key}"]`).focus();
      return;
    } else if (key.startsWith('question-')) {
      question = Number(key.slice(9));
    } else if (key === 'previous' || key === 'next') {
      question += key === 'next' ? 1 : -1;
    } else if (key === 'finish') {
      const correct = sampleQuestions.filter((item, index) => item.answer === answers[index]).length;
      const attempted = answers.filter(value => value !== undefined).length;
      report = {
        correct, incorrect: attempted - correct, unanswered: sampleQuestions.length - attempted,
        accuracy: attempted ? Math.round(100 * correct / attempted) : 0
      };
      page = 'report';
    } else if (key === 'solutions') {
      question = 0;
      page = 'solutions';
    } else if (key === 'report' || key === 'instructions') {
      page = key;
    } else {
      return;
    }
    render();
  });

  return { open, reset, leave: () => root.querySelector('video')?.pause() };
}
