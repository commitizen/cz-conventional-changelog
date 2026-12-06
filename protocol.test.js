import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from 'chai';
import { ask, readConfig, run } from './protocol.js';

var root = path.dirname(fileURLToPath(import.meta.url));

// A stand-in for @inquirer/prompts that answers from a list, in order, and
// records each call. Like the real prompts, input() runs validate on the
// answer and rejects an invalid one.
function fakePrompts(replies) {
  var queue = replies.slice();
  var calls = [];
  function next(kind, config) {
    calls.push({ kind, config });
    var reply = queue.shift();
    if (kind === 'input' && config.validate) {
      var valid = config.validate(reply);
      if (valid !== true) {
        return Promise.reject(new Error('invalid answer: ' + valid));
      }
    }
    return Promise.resolve(reply);
  }
  return {
    calls,
    select: (config) => next('select', config),
    input: (config) => next('input', config),
    confirm: (config) => next('confirm', config),
  };
}

function noCommitlint() {
  return Promise.reject(new Error('no commitlint'));
}

describe('adapter protocol', function () {
  var base;

  beforeEach(function () {
    base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cz-cc-')));
  });

  afterEach(function () {
    fs.rmSync(base, { recursive: true, force: true });
  });

  function configFile(config) {
    var file = path.join(base, 'config.json');
    fs.writeFileSync(file, JSON.stringify(config));
    return file;
  }

  describe('ask', function () {
    it('maps list, input and confirm questions onto @inquirer/prompts', async function () {
      var prompts = fakePrompts(['feat', 'Hello', true]);
      var answers = await ask(
        [
          { type: 'list', name: 'type', message: 'Type?', choices: ['feat'] },
          { type: 'input', name: 'subject', message: 'Subject?' },
          { type: 'confirm', name: 'ok', message: 'OK?', default: false },
        ],
        prompts,
      );
      expect(answers).to.deep.equal({
        type: 'feat',
        subject: 'Hello',
        ok: true,
      });
      expect(prompts.calls.map((call) => call.kind)).to.deep.equal([
        'select',
        'input',
        'confirm',
      ]);
      expect(prompts.calls[0].config.choices).to.deep.equal(['feat']);
      expect(prompts.calls[2].config.default).to.equal(false);
    });

    it('skips questions whose `when` is false and builds messages from earlier answers', async function () {
      var prompts = fakePrompts(['fix', 'body']);
      var answers = await ask(
        [
          { type: 'list', name: 'type', message: 'Type?', choices: [] },
          {
            type: 'input',
            name: 'skipped',
            message: 'Never',
            when: () => false,
          },
          {
            type: 'input',
            name: 'body',
            message: (answers) => 'Body for ' + answers.type + '?',
            when: (answers) => answers.type === 'fix',
          },
        ],
        prompts,
      );
      expect(answers).to.deep.equal({ type: 'fix', body: 'body' });
      expect(prompts.calls[1].config.message).to.equal('Body for fix?');
    });

    it('validates the filtered value and stores it, as Inquirer.js 8 does', async function () {
      var validated = [];
      var prompts = fakePrompts(['  Hello  ']);
      var answers = await ask(
        [
          {
            type: 'input',
            name: 'subject',
            message: 'Subject?',
            filter: (value) => value.trim(),
            validate: (value, answers) => {
              validated.push([value, { ...answers }]);
              return true;
            },
          },
        ],
        prompts,
      );
      expect(answers.subject).to.equal('Hello');
      expect(validated).to.deep.equal([['Hello', {}]]);
    });

    it('passes the answers so far to the transformer', async function () {
      var prompts = fakePrompts(['feat', 'x']);
      await ask(
        [
          { type: 'list', name: 'type', message: 'Type?', choices: [] },
          {
            type: 'input',
            name: 'subject',
            message: 'Subject?',
            transformer: (input, answers, flags) =>
              [input, answers.type, flags.isFinal].join('|'),
          },
        ],
        prompts,
      );
      var transformer = prompts.calls[1].config.transformer;
      expect(transformer('ab', { isFinal: false })).to.equal('ab|feat|false');
    });
  });

  describe('readConfig', function () {
    it('reads the config commitizen passes in CZ_CONFIG_FILE', function () {
      var file = configFile({ maxHeaderWidth: 50 });
      expect(readConfig({ CZ_CONFIG_FILE: file })).to.deep.equal({
        maxHeaderWidth: 50,
      });
    });

    it('finds the config itself when run without commitizen', function () {
      var savedCwd = process.cwd();
      fs.writeFileSync(path.join(base, '.czrc'), '{ "defaultType": "fix" }');
      process.chdir(base);
      try {
        expect(readConfig({})).to.deep.equal({ defaultType: 'fix' });
      } finally {
        process.chdir(savedCwd);
      }
    });
  });

  describe('run', function () {
    it('asks the conventional changelog questions and returns the message', async function () {
      // type, scope, subject, body, isBreaking, breakingBody (asked because
      // there is no body), breaking, isIssueAffected, issues (issuesBody is
      // skipped because breakingBody was answered)
      var prompts = fakePrompts([
        'feat',
        'Parser',
        'Add a thing.',
        '',
        true,
        'why',
        'the old thing is gone',
        true,
        'closes #1',
      ]);
      var message = await run(
        { CZ_CONFIG_FILE: configFile({}) },
        prompts,
        noCommitlint,
      );
      expect(message).to.equal(
        'feat(parser): add a thing\n\n' +
          'BREAKING CHANGE: the old thing is gone\n\n' +
          'closes #1',
      );
    });

    it('uses the config from CZ_CONFIG_FILE and the environment', async function () {
      var prompts = fakePrompts(['docs', '', 'readme', '', false, false]);
      var message = await run(
        {
          CZ_CONFIG_FILE: configFile({
            types: { docs: { description: 'Docs' } },
            disableSubjectLowerCase: true,
          }),
          CZ_SCOPE: 'default-scope',
        },
        prompts,
        noCommitlint,
      );
      expect(prompts.calls[0].config.choices).to.deep.equal([
        { name: 'docs: Docs', value: 'docs' },
      ]);
      expect(prompts.calls[1].config.default).to.equal('default-scope');
      expect(message).to.equal('docs: readme');
    });

    it('rejects a subject that is too long', async function () {
      var prompts = fakePrompts(['feat', '', 'x'.repeat(30)]);
      var error = await run(
        { CZ_CONFIG_FILE: configFile({ maxHeaderWidth: 20 }) },
        prompts,
        noCommitlint,
      ).catch((error) => error);
      expect(error.message).to.match(
        /Subject length must be less than or equal to 14/,
      );
    });
  });

  describe('package.json', function () {
    it('declares protocol 1 with a bin that is published', function () {
      var packageJson = JSON.parse(
        fs.readFileSync(path.join(root, 'package.json'), 'utf8'),
      );
      expect(packageJson.commitizenAdapter).to.deep.equal({
        protocol: [1],
        bin: './bin.js',
      });
      expect(packageJson.files).to.include.members(['bin.js', 'protocol.js']);
    });
  });

  describe('bin.js', function () {
    it('exits with 130 and writes nothing when the prompt is cancelled', function () {
      // With no input at all, @inquirer/prompts ends the prompt as if the
      // user had pressed Ctrl-C.
      var messageFile = path.join(base, 'MESSAGE');
      fs.writeFileSync(messageFile, '');
      var result = spawnSync(process.execPath, [path.join(root, 'bin.js')], {
        cwd: base,
        input: '',
        encoding: 'utf8',
        env: {
          ...process.env,
          CZ_PROTOCOL: '1',
          CZ_MESSAGE_FILE: messageFile,
          CZ_CONFIG_FILE: configFile({}),
        },
        timeout: 20000,
      });
      expect(result.status, result.stderr).to.equal(130);
      expect(fs.readFileSync(messageFile, 'utf8')).to.equal('');
    });
  });
});
