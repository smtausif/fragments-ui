import { signIn, signOut, getUser, isBasicAuth } from './auth.js';
import { apiUrl } from './config.js';
import {
  getUserFragments, createFragment, getFragment, getFragmentMetadata,
  updateFragment, deleteFragment,
} from './api.js';
import { supportedTypes, conversionFormats, mimeType, isImage, validateContent } from './fragments.js';

export async function init() {
  const element = (id) => document.getElementById(id);
  const userSection = element('user');
  const loginBtn = element('login');
  const logoutBtn = element('logout');
  const result = element('result');
  const fragmentsList = element('fragments-list');
  const createType = element('fragment-type');
  const convertType = element('conversion-type');
  let user = null;
  let selected = null;
  let editorReady = false;
  let busy = false;
  let imageUrl = null;

  element('api-url').textContent = apiUrl;
  for (const type of supportedTypes) createType.add(new Option(type, type));
  if (isBasicAuth) loginBtn.textContent = 'Log in with local test account';

  function message(text, error = false) {
    result.textContent = text;
    result.setAttribute('role', error ? 'alert' : 'status');
    result.dataset.error = String(error);
  }

  function releasePreview() {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = null;
    element('fragment-image').removeAttribute('src');
    element('fragment-image').hidden = true;
    element('html-preview').srcdoc = '';
    element('html-preview').hidden = true;
  }

  function syncControls() {
    loginBtn.hidden = Boolean(user);
    loginBtn.disabled = busy;
    logoutBtn.hidden = !user;
    logoutBtn.disabled = busy;
    userSection.hidden = !user;
    element('create-fields').disabled = busy || !user;
    element('update-fields').disabled = busy || !selected || !editorReady || !user;
    element('refresh-fragments').disabled = busy || !user;
    convertType.disabled = busy || !selected;
    document.querySelectorAll('[data-fragment-action]').forEach((button) => {
      button.disabled = busy || !selected || !user;
    });
    element('view-html').disabled = busy || !selected || mimeType(selected.type) !== 'text/markdown';
    document.querySelectorAll('.select-fragment').forEach((button) => { button.disabled = busy; });
  }

  async function run(label, action) {
    if (busy) return;
    busy = true;
    syncControls();
    message(`${label}…`);
    try {
      await action();
    } catch (error) {
      message(error.message || 'The operation failed. Please try again.', true);
      if (error.status === 401) {
        user = null;
        clearSelection();
      }
    } finally {
      busy = false;
      syncControls();
    }
  }

  function showMetadata(fragment) {
    element('selected-fragment').textContent = `Selected: ${fragment.id} (${fragment.type})`;
    element('metadata-output').textContent = JSON.stringify(fragment, null, 2);
    element('update-type').textContent = fragment.type;
  }

  function clearSelection() {
    selected = null;
    editorReady = false;
    releasePreview();
    element('selected-fragment').textContent = 'No fragment selected.';
    element('metadata-output').textContent = 'Select a fragment to see complete metadata.';
    element('fragment-output').textContent = 'No content loaded.';
    element('fragment-output').hidden = false;
    element('response-type').textContent = '';
    element('update-text').value = '';
    element('update-file').value = '';
    element('update-type').textContent = 'No fragment selected';
    convertType.replaceChildren();
  }

  function renderContent(response) {
    releasePreview();
    const output = element('fragment-output');
    element('response-type').textContent = `Response Content-Type: ${response.contentType}`;
    output.hidden = isImage(response.contentType);
    if (isImage(response.contentType)) {
      imageUrl = URL.createObjectURL(response.content);
      element('fragment-image').src = imageUrl;
      element('fragment-image').alt = `Fragment ${selected.id} (${response.contentType})`;
      element('fragment-image').hidden = false;
    } else {
      output.textContent = response.content;
      if (mimeType(response.contentType) === 'text/html') {
        // Render fragment HTML in an isolated frame with scripts and network disabled.
        element('html-preview').srcdoc = '<!doctype html><meta http-equiv="Content-Security-Policy" ' +
          'content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data: blob:">' + response.content;
        element('html-preview').hidden = false;
      }
    }
  }

  async function openFragment(fragment) {
    selected = fragment;
    editorReady = false;
    showMetadata(fragment);
    convertType.replaceChildren(...conversionFormats(fragment.type).map((type) => new Option(type, type)));
    element('update-text-input').hidden = isImage(fragment.type);
    element('update-file-input').hidden = !isImage(fragment.type);
    element('update-file').accept = mimeType(fragment.type);
    element('update-file').value = '';
    element('update-text').value = '';
    releasePreview();
    element('fragment-output').hidden = false;
    element('fragment-output').textContent = 'Loading original content…';
    element('response-type').textContent = '';
    const response = await getFragment(user, fragment.id);
    renderContent(response);
    if (!isImage(fragment.type)) element('update-text').value = response.content;
    editorReady = true;
  }

  async function refreshFragments() {
    const response = await getUserFragments(user);
    const fragments = response.fragments;
    if (!Array.isArray(fragments)) throw new Error('The API returned an invalid fragment list.');
    fragmentsList.replaceChildren();
    if (!fragments.length) {
      const cell = fragmentsList.insertRow().insertCell();
      cell.colSpan = 7;
      cell.textContent = 'No fragments found. Create one above.';
    }
    for (const fragment of fragments) {
      const row = fragmentsList.insertRow();
      for (const key of ['id', 'type', 'size', 'created', 'updated', 'ownerId']) {
        row.insertCell().textContent = fragment[key];
      }
      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'select-fragment';
      selectBtn.textContent = 'Select';
      selectBtn.setAttribute('aria-label', `Select fragment ${fragment.id}`);
      selectBtn.onclick = () => run('Loading fragment', async () => {
        await openFragment(fragment);
        message('Fragment loaded. You can view, convert, update or delete it.');
      });
      row.insertCell().appendChild(selectBtn);
    }
    if (selected) {
      const current = fragments.find((fragment) => fragment.id === selected.id);
      if (current) { selected = current; showMetadata(current); }
      else clearSelection();
    }
  }

  function syncCreateType() {
    const image = isImage(createType.value);
    element('create-text-input').hidden = image;
    element('create-file-input').hidden = !image;
    element('fragment-file').accept = createType.value;
    element('fragment-file').value = '';
  }
  createType.onchange = syncCreateType;
  syncCreateType();

  loginBtn.onclick = () => run('Opening login', async () => {
    try { await signIn(); }
    catch { throw new Error('Unable to open login. Check the Cognito configuration and try again.'); }
  });
  logoutBtn.onclick = () => run('Logging out', async () => {
    await signOut();
    user = null;
    fragmentsList.replaceChildren();
    clearSelection();
    message('Logged out.');
  });

  element('create-form').onsubmit = (event) => {
    event.preventDefault();
    return run('Creating fragment', async () => {
      const type = createType.value;
      const content = isImage(type) ? element('fragment-file').files[0] : element('fragment-text').value;
      validateContent(content, type);
      const response = await createFragment(user, content, type);
      element('location-header').textContent = response.location || 'Location header was unavailable.';
      element('fragment-text').value = '';
      element('fragment-file').value = '';
      await refreshFragments();
      await openFragment(response.data.fragment);
      message('Fragment created successfully.');
    });
  };

  element('refresh-fragments').onclick = () => run('Refreshing fragments', async () => {
    await refreshFragments();
    message('Fragment list refreshed.');
  });
  element('view-original').onclick = () => run('Loading original', async () => {
    await openFragment(selected);
    message('Original fragment loaded.');
  });
  element('view-converted').onclick = () => run('Converting fragment', async () => {
    renderContent(await getFragment(user, selected.id, convertType.value));
    message(`Viewed as ${convertType.value}. Stored data and metadata are unchanged.`);
  });
  element('view-html').onclick = () => run('Converting Markdown to HTML', async () => {
    convertType.value = 'text/html';
    renderContent(await getFragment(user, selected.id, 'text/html'));
    message('Markdown viewed as HTML. Stored data and metadata are unchanged.');
  });
  element('view-metadata').onclick = () => run('Loading metadata', async () => {
    const response = await getFragmentMetadata(user, selected.id);
    selected = response.fragment;
    showMetadata(selected);
    message('Metadata refreshed.');
  });
  element('update-form').onsubmit = (event) => {
    event.preventDefault();
    return run('Updating fragment', async () => {
      const content = isImage(selected.type) ? element('update-file').files[0] : element('update-text').value;
      validateContent(content, selected.type);
      const response = await updateFragment(user, selected.id, content, selected.type);
      await refreshFragments();
      await openFragment(response.fragment);
      message('Fragment updated successfully.');
    });
  };
  element('delete-fragment').onclick = () => run('Deleting fragment', async () => {
    await deleteFragment(user, selected.id);
    clearSelection();
    await refreshFragments();
    message('Fragment deleted successfully.');
  });

  window.addEventListener('pagehide', releasePreview);
  syncControls();
  try { user = await getUser(); }
  catch (error) {
    message(isBasicAuth ? error.message : 'Login could not be completed. Please log in again.', true);
    syncControls();
    return;
  }
  syncControls();
  if (!user) { message('Log in to manage your fragments.'); return; }
  userSection.querySelector('.username').textContent = user.username;
  await run('Loading fragments', async () => {
    await refreshFragments();
    message('Ready. Select a fragment or create one.');
  });
}

window.addEventListener('DOMContentLoaded', () => {
  init().catch(() => {
    document.getElementById('result').textContent = 'Unable to initialize the app. Check the configuration and reload.';
  });
});
