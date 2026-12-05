import type { Category } from './index';

/** Names and one-line meanings of the five checks, in label order. */
export const CATEGORY_INFO: Record<Category, { title: string; meaning: string }> = {
  contacts: { title: 'Contacts', meaning: 'Hosts its commands or scripts connect to.' },
  sends: { title: 'Sends', meaning: 'Data those commands send out: request bodies, files, environment variables.' },
  'runs-remote-code': { title: 'Runs remote code', meaning: 'Downloads that are executed: piped into a shell, downloaded then run, or run through a package runner.' },
  unpinned: { title: 'Unpinned', meaning: 'Downloads and installs with no fixed version, so what runs can change later.' },
  'sidesteps-checks': { title: 'Sidesteps checks', meaning: 'Instructions written to get around checks or to keep you uninformed.' },
};
