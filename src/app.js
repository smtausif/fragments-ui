
import { signIn, getUser } from './auth';
import {
  getUserFragments,
  createFragment,
  getFragment,
  getFragmentMetadata,
} from './api';

async function init() {
  const userSection = document.querySelector('#user');
  const loginBtn = document.querySelector('#login');
  const createBtn = document.querySelector('#create-fragment');
  const fragmentText = document.querySelector('#fragment-text');
  const fragmentType = document.querySelector('#fragment-type');
  const result = document.querySelector('#result');
  const locationHeader = document.querySelector('#location-header');
  const refreshBtn = document.querySelector('#refresh-fragments');
  const fragmentsList = document.querySelector('#fragments-list');
  const selectedFragment = document.querySelector('#selected-fragment');
  const fragmentOutput = document.querySelector('#fragment-output');
  const viewOriginalBtn = document.querySelector('#view-original');
  const viewHtmlBtn = document.querySelector('#view-html');
  const viewMetadataBtn = document.querySelector('#view-metadata');

  let selectedId = null;
  let selectedType = null;

  loginBtn.onclick = () => signIn();

  const user = await getUser();

  if (!user) {
    return;
  }

  userSection.hidden = false;
  userSection.querySelector('.username').textContent = user.username;
  loginBtn.disabled = true;

  // Display all fragments with expanded metadata.
  async function refreshFragments() {
    fragmentsList.innerHTML = '';

    try {
      const response = await getUserFragments(user);
      const fragments = response.fragments || [];

      if (fragments.length === 0) {
        const row = fragmentsList.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 5;
        cell.textContent = 'No fragments found.';
        return;
      }

      fragments.forEach((fragment) => {
        const row = fragmentsList.insertRow();

        row.insertCell().textContent = fragment.id;
        row.insertCell().textContent = fragment.type;
        row.insertCell().textContent = fragment.size;
        row.insertCell().textContent = fragment.created;

        const actionCell = row.insertCell();
        const selectBtn = document.createElement('button');

        selectBtn.textContent = 'Select';

        selectBtn.onclick = () => {
          selectedId = fragment.id;
          selectedType = fragment.type;

          selectedFragment.textContent =
            `Selected: ${fragment.id} (${fragment.type})`;

          fragmentOutput.textContent =
            'Choose an action to retrieve this fragment.';

          viewHtmlBtn.disabled = fragment.type !== 'text/markdown';
        };

        actionCell.appendChild(selectBtn);
      });
    } catch (err) {
      console.error('Unable to load fragments:', err);
      const row = fragmentsList.insertRow();
      const cell = row.insertCell();
      cell.colSpan = 5;
      cell.textContent = `Unable to load fragments: ${err.message}`;
    }
  }

  // Create a fragment with the chosen content type.
  createBtn.onclick = async () => {
    const content = fragmentText.value;
    const type = fragmentType.value;

    if (!content.trim()) {
      result.textContent = 'Please enter some content.';
      return;
    }

    if (type === 'application/json') {
      try {
        JSON.parse(content);
      } catch {
        result.textContent = 'Please enter valid JSON.';
        return;
      }
    }

    createBtn.disabled = true;
    result.textContent = 'Creating fragment...';

    try {
      const response = await createFragment(user, content, type);

      result.textContent = 'Fragment created successfully!';
      locationHeader.textContent =
        response.location || 'Location header was not available.';

      fragmentText.value = '';

      await refreshFragments();
    } catch (err) {
      console.error('Unable to create fragment:', err);
      result.textContent = `Error: ${err.message}`;
    } finally {
      createBtn.disabled = false;
    }
  };

  refreshBtn.onclick = refreshFragments;

  // Retrieve original content.
  viewOriginalBtn.onclick = async () => {
    if (!selectedId) {
      fragmentOutput.textContent = 'Please select a fragment first.';
      return;
    }

    try {
      const response = await getFragment(user, selectedId, selectedType);

      fragmentOutput.textContent = response.content;
    } catch (err) {
      fragmentOutput.textContent = `Error: ${err.message}`;
    }
  };

  // Request Markdown converted to HTML.
  viewHtmlBtn.onclick = async () => {
    if (!selectedId) {
      fragmentOutput.textContent = 'Please select a fragment first.';
      return;
    }

    if (selectedType !== 'text/markdown') {
      fragmentOutput.textContent =
        'HTML conversion is only available for Markdown fragments.';
      return;
    }

    try {
      const response = await getFragment(user, selectedId, 'text/html');

      fragmentOutput.textContent = response.content;
    } catch (err) {
      fragmentOutput.textContent = `Error: ${err.message}`;
    }
  };

  // Retrieve metadata for the selected fragment.
  viewMetadataBtn.onclick = async () => {
    if (!selectedId) {
      fragmentOutput.textContent = 'Please select a fragment first.';
      return;
    }

    try {
      const metadata = await getFragmentMetadata(user, selectedId);

      fragmentOutput.textContent = JSON.stringify(metadata, null, 2);
    } catch (err) {
      fragmentOutput.textContent = `Error: ${err.message}`;
    }
  };

  viewHtmlBtn.disabled = true;

  await refreshFragments();
}

addEventListener('DOMContentLoaded', init);
