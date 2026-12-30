import { categories } from './projects.js';

const authPanel = document.querySelector('#auth');
const authForm = document.querySelector('#auth-form');
const authStatus = document.querySelector('#auth-status');
const owner = document.querySelector('#owner');
const ownerStatus = document.querySelector('#owner-status');
const testimonialForm = document.querySelector('#testimonial-form');
const testimonialStatus = document.querySelector('#testimonial-status');
const testimonialList = document.querySelector('#testimonial-list');
const inquiryList = document.querySelector('#expert-inquiries-list');
const inquiryStatus = document.querySelector('#expert-inquiries-status');
const studentNoticeForm = document.querySelector('#student-notice-form');
const studentNoticeStatus = document.querySelector('#student-notice-status');
const projectForm = document.querySelector('#project-form');
const projectStatus = document.querySelector('#project-status');
const list = document.querySelector('#admin-list');
const listStatus = document.querySelector('#list-status');
const preview = document.querySelector('#thumbnail-preview');
const cancelEdit = document.querySelector('#reset-editor');
const editorTitle = document.querySelector('#editor-title');
const field = name => projectForm.elements.namedItem(name);
let editing = null;
let pastedImage = null;
let previewUrl = null;
let setup = false;

for (const category of categories) field('category').add(new Option(category, category));

studentNoticeForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter;
  studentNoticeStatus.textContent = '';
  button.disabled = true;
  try {
    await api('student-notifications', 'POST', Object.fromEntries(new FormData(studentNoticeForm)));
    studentNoticeForm.reset();
    studentNoticeStatus.textContent = 'Notification published.';
  } catch (error) {
    studentNoticeStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

async function api(path, method = 'GET', body) {
  const options = { method };
  if (body) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }
  const response = await fetch('/api/admin/' + path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function showAuth(allowSetup) {
  setup = allowSetup;
  owner.hidden = true;
  authPanel.hidden = false;
  document.querySelector('#auth-title').textContent = setup ? 'Create owner account' : 'Admin sign in';
  document.querySelector('#auth-intro').textContent = setup
    ? 'Set up the owner account for publishing Neowise projects.'
    : 'Sign in to manage the projects on your landing page.';
  document.querySelector('#setup-field').hidden = !setup;
  authForm.elements.setupCode.required = setup;
  authForm.elements.password.autocomplete = setup ? 'new-password' : 'current-password';
  authForm.elements.password.minLength = setup ? 12 : 0;
  authForm.querySelector('button').textContent = setup ? 'Create account' : 'Sign in';
}

async function showOwner(moveFocus = false) {
  authPanel.hidden = true;
  owner.hidden = false;
  if (moveFocus) document.querySelector('#owner-title').focus();
  await Promise.all([loadProjects(), loadTestimonials(), loadExpertInquiries()]);
}

async function loadExpertInquiries() {
  inquiryStatus.textContent = 'Loading inquiries…';
  try {
    const inquiries = await api('expert-inquiries');
    if (owner.hidden) return;
    inquiryList.replaceChildren(...inquiries.map(inquiry => {
      const item = document.createElement('li');
      const details = document.createElement('div');
      const name = document.createElement('strong');
      const contact = document.createElement('p');
      const message = document.createElement('p');
      const received = document.createElement('small');
      name.textContent = inquiry.name;
      contact.textContent = inquiry.email + ' · ' + inquiry.phone;
      message.textContent = inquiry.message;
      received.textContent = new Date(inquiry.created_at).toLocaleString();
      details.append(name, contact, message, received);
      item.append(details);
      return item;
    }));
    inquiryStatus.textContent = inquiries.length ? '' : 'No inquiries yet.';
  } catch (error) {
    if (!owner.hidden) inquiryStatus.textContent = error.message;
  }
}

authForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter;
  authStatus.textContent = '';
  button.disabled = true;
  try {
    await api(setup ? 'signup' : 'signin', 'POST', Object.fromEntries(new FormData(authForm)));
    authForm.reset();
    await showOwner(true);
  } catch (error) {
    authStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#sign-out').addEventListener('click', async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await api('signout', 'POST', {});
    resetEditor();
    list.replaceChildren();
    testimonialForm.reset();
    testimonialList.replaceChildren();
    testimonialStatus.textContent = '';
    inquiryList.replaceChildren();
    inquiryStatus.textContent = '';
    studentNoticeForm.reset();
    studentNoticeStatus.textContent = '';
    ownerStatus.textContent = '';
    showAuth(false);
    authForm.elements.email.focus();
  } catch (error) {
    ownerStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

function showPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  const file = pastedImage || field('imageFile').files[0];
  previewUrl = file ? URL.createObjectURL(file) : null;
  const link = field('imageUrl').value.trim();
  const src = previewUrl || (/^https:\/\//i.test(link) ? link : editing?.image);
  preview.hidden = !src;
  if (src) preview.src = src;
  else preview.removeAttribute('src');
}

function resetEditor() {
  editing = null;
  pastedImage = null;
  projectForm.reset();
  editorTitle.textContent = 'Add a project';
  projectForm.querySelector('[value="draft"]').textContent = 'Save draft';
  cancelEdit.hidden = true;
  projectStatus.textContent = '';
  showPreview();
}

function loadEditor(project) {
  resetEditor();
  editing = project;
  for (const name of ['title', 'category', 'description', 'url']) field(name).value = project[name];
  field('imageUrl').value = project.imageUrl || '';
  editorTitle.textContent = 'Edit project';
  projectForm.querySelector('[value="draft"]').textContent = project.published ? 'Save as draft' : 'Save draft';
  cancelEdit.hidden = false;
  showPreview();
  editorTitle.focus();
}

async function loadProjects() {
  listStatus.textContent = 'Loading projects…';
  try {
    const projects = await api('projects');
    list.replaceChildren(...projects.map(project => {
      const item = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = project.title;
      const caption = document.createElement('small');
      caption.textContent = project.category + (project.published ? ' · Published' : ' · Draft');
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'button outline';
      edit.textContent = 'Edit';
      edit.setAttribute('aria-label', 'Edit ' + project.title);
      edit.addEventListener('click', () => loadEditor(project));
      const copy = document.createElement('div');
      copy.append(name, caption);
      item.append(copy, edit);
      return item;
    }));
    listStatus.textContent = projects.length ? '' : 'Add a project to start building your portfolio.';
  } catch (error) {
    listStatus.textContent = error.message;
  }
}

async function loadTestimonials(message = '') {
  try {
    const entries = await api('testimonials');
    testimonialList.replaceChildren(...entries.map(entry => {
      const item = document.createElement('li');
      const copy = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = entry.name;
      const quote = document.createElement('p');
      quote.textContent = entry.quote;
      const state = document.createElement('small');
      state.textContent = entry.published ? 'Published' : 'Hidden';
      copy.append(name, quote, state);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button outline';
      button.textContent = entry.published ? 'Unpublish' : 'Publish';
      button.setAttribute('aria-label', button.textContent + ' testimonial by ' + entry.name);
      button.addEventListener('click', async () => {
        button.disabled = true;
        try {
          await api('testimonials/' + entry.id, 'PUT', { published: !entry.published });
          await loadTestimonials(entry.published ? 'Testimonial unpublished.' : 'Testimonial published.');
          testimonialForm.elements.quote.focus();
        } catch (error) {
          testimonialStatus.textContent = error.message;
        } finally {
          button.disabled = false;
        }
      });
      item.append(copy, button);
      return item;
    }));
    testimonialStatus.textContent = message || (entries.length ? '' : 'Add an approved client quote.');
  } catch (error) {
    testimonialStatus.textContent = error.message;
  }
}

testimonialForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  try {
    await api('testimonials', 'POST', Object.fromEntries(new FormData(testimonialForm)));
    testimonialForm.reset();
    await loadTestimonials('Testimonial published.');
  } catch (error) {
    testimonialStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

function readImage(file) {
  if (file.size > 3 * 1024 * 1024) throw new Error('Choose a thumbnail under 3 MB.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(reader.result));
    reader.addEventListener('error', () => reject(new Error('Could not read the thumbnail. Choose the file again.')));
    reader.readAsDataURL(file);
  });
}

field('imageFile').addEventListener('change', () => {
  pastedImage = null;
  showPreview();
});
field('imageUrl').addEventListener('change', () => {
  if (field('imageUrl').value.trim()) {
    pastedImage = null;
    field('imageFile').value = '';
  }
  showPreview();
});
projectForm.addEventListener('paste', event => {
  const image = [...event.clipboardData.files].find(file => file.type.startsWith('image/'));
  if (!image) return;
  event.preventDefault();
  pastedImage = image;
  field('imageFile').value = '';
  field('imageUrl').value = '';
  showPreview();
  projectStatus.textContent = 'Thumbnail pasted.';
});
cancelEdit.addEventListener('click', () => {
  resetEditor();
  editorTitle.focus();
});

projectForm.addEventListener('submit', async event => {
  event.preventDefault();
  const buttons = [...projectForm.querySelectorAll('button')];
  for (const button of buttons) button.disabled = true;
  projectStatus.textContent = '';
  try {
    const body = Object.fromEntries(new FormData(projectForm));
    delete body.imageFile;
    const file = pastedImage || field('imageFile').files[0];
    if (file) body.imageData = await readImage(file);
    body.published = event.submitter.value === 'publish';
    await api(editing ? 'projects/' + editing.id : 'projects', editing ? 'PUT' : 'POST', body);
    resetEditor();
    projectStatus.textContent = body.published ? 'Project published.' : 'Draft saved.';
    await loadProjects();
  } catch (error) {
    projectStatus.textContent = error.message;
  } finally {
    for (const button of buttons) button.disabled = false;
  }
});

const loading = document.querySelector('#loading');
try {
  const session = await api('session');
  loading.hidden = true;
  if (session.signedIn) await showOwner();
  else showAuth(session.setup);
} catch (error) {
  loading.textContent = error.message;
}
