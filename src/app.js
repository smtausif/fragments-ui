import { signIn, getUser } from './auth';
import { getUserFragments } from './api';

async function init() {
  // Get our UI elements
  const userSection = document.querySelector('#user');
  const loginBtn = document.querySelector('#login');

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

  // Display the username
  userSection.querySelector('.username').innerText = user.username;

  // Disable Login button after authentication
  loginBtn.disabled = true;

  // Get the user's fragments from the API
  await getUserFragments(user);
}

// Wait until the page is ready
addEventListener('DOMContentLoaded', init);