import { signIn, getUser } from './auth';
import { getUserFragments, createFragment } from './api';

async function init() {
  const userSection = document.querySelector('#user');
  const loginBtn = document.querySelector('#login');
  const createBtn = document.querySelector('#create-fragment');
  const fragmentText = document.querySelector('#fragment-text');
  const result = document.querySelector('#result');

  // Sign in using Amazon Cognito
  loginBtn.onclick = () => {
    signIn();
  };

  // Check whether the user is already signed in
  const user = await getUser();

  if (!user) {
    return;
  }

  // Show the user section
  userSection.hidden = false;

  // Display username
  userSection.querySelector('.username').innerText = user.username;

  // Disable login after authentication
  loginBtn.disabled = true;

  // Get existing fragments
  await getUserFragments(user);

  // Create a new text fragment
  createBtn.onclick = async () => {
    const text = fragmentText.value.trim();

    if (!text) {
      result.innerText = 'Please enter some text.';
      return;
    }

    try {
      const response = await createFragment(user, text);

      result.innerText = `Fragment created successfully: ${response.location}`;

      console.log('Created fragment response:', response);
    } catch (err) {
      console.error('Unable to create fragment', err);
      result.innerText = 'Unable to create fragment.';
    }
  };
}

// Wait until the page is ready
addEventListener('DOMContentLoaded', init);