#!/usr/bin/env node
// The program commitizen 5.1 and later run (see "commitizenAdapter" in
// package.json). It writes the commit message to CZ_MESSAGE_FILE. Run on its
// own (`node bin.js`), it prints the message instead.
import fs from 'node:fs';
import * as prompts from '@inquirer/prompts';
import { run } from './protocol.js';

let message;
try {
  message = await run(process.env, prompts, () => import('@commitlint/load'));
} catch (error) {
  // Ctrl-C: exit non-zero, so commitizen commits nothing.
  if (error && error.name === 'ExitPromptError') {
    process.exit(130);
  }
  throw error;
}

if (process.env.CZ_MESSAGE_FILE) {
  fs.writeFileSync(process.env.CZ_MESSAGE_FILE, message);
} else {
  process.stdout.write(message + '\n');
}
