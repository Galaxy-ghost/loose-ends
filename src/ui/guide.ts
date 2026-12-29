import { el, link } from './dom.ts';

export function guide() {
  const panel = el('div'),
    steps = el('ol');
  for (const step of [
    'Open Safari and type applefeedback:// in the address bar. Apple’s Feedback app opens. It may ask you to sign in.',
    'Start a new report about iOS.',
    'For the area, choose Settings, then iPhone Storage.',
    'Tap Gather iOS Storage Logs and wait a few minutes.',
    'Tap the result, then the file that starts with FilesystemMeta. Tap Share, then Save to Files.',
    'Leave without sending the report.',
    'Come back here and choose the file.',
  ])
    steps.append(el('li', step));
  panel.append(
    el(
      'p',
      'Your iPhone can list every file it holds. Apple built the tool, it is free, and it is already on your phone.',
    ),
    el('h3', 'On your iPhone'),
    steps,
    el('h3', 'No Share button?'),
    el(
      'p',
      'Open Settings, Privacy & Security, Analytics & Improvements, Analytics Data. Find the file that starts with FilesystemMeta, tap it, then Share.',
    ),
    el('h3', 'Apple’s profile'),
    link(
      'Disk Space Diagnostics',
      'https://developer.apple.com/feedback-assistant/profiles-and-logs/?name=FSMetadata',
    ),
    el(
      'p',
      'Sign in, install it, then open Settings, Privacy & Security, Analytics & Improvements and tap Snapshot filesystem metadata. Remove the profile when you are done. Menus differ between iOS versions.',
    ),
    el('h3', 'Keep the file private'),
    el(
      'p',
      'The file lists the names of your apps and files, and sometimes phone numbers. It does not hold your photos or messages. Loose Ends reads it on this device and sends nothing. Do not post the file or give it to a chatbot.',
    ),
    el(
      'p',
      'A summary without paths or filenames stays in this browser for the next comparison. You can forget it in List.',
    ),
    el('h3', 'About sizes'),
    el(
      'p',
      'Sizes are “up to”. Some files on an iPhone share the same data, so deleting them can give back less than the list says.',
    ),
  );
  return panel;
}
