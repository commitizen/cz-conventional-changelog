import fs from 'node:fs';
import { load } from '@commitizen/config';
import { buildQuestions, formatCommit } from './engine.js';
import { applyCommitlintConfig, buildOptions } from './options.js';

// The adapter protocol side of cz-conventional-changelog. commitizen 5.1 and
// later run bin.js as a program (see "commitizenAdapter" in package.json)
// instead of calling the legacy prompter with commitizen's inquirer.

// Asks Inquirer.js 8 style questions (the ones buildQuestions() returns) with
// @inquirer/prompts, so both kinds of adapter share one list of questions.
// Supports what buildQuestions() uses: list, input and confirm questions with
// `when`, a message function, `default`, `validate`, `transformer` and `filter`.
export async function ask(questions, prompts) {
  var answers = {};
  for (var question of questions) {
    if (question.when && !question.when(answers)) {
      continue;
    }
    let current = question;
    let message =
      typeof current.message === 'function'
        ? current.message(answers)
        : current.message;
    let filter = function (value) {
      return current.filter ? current.filter(value, answers) : value;
    };

    let value;
    if (current.type === 'list') {
      value = await prompts.select({
        message,
        choices: current.choices,
        default: current.default,
      });
    } else if (current.type === 'confirm') {
      value = await prompts.confirm({ message, default: current.default });
    } else {
      value = await prompts.input({
        message,
        default: current.default,
        // Inquirer.js 8 validates the filtered value.
        validate:
          current.validate &&
          function (input) {
            return current.validate(filter(input), answers);
          },
        transformer:
          current.transformer &&
          function (input, flags) {
            return current.transformer(input, answers, flags);
          },
      });
    }
    answers[current.name] = filter(value);
  }
  return answers;
}

// Reads the commitizen config commitizen passed in CZ_CONFIG_FILE. Run on its
// own, without commitizen, the adapter finds the config itself.
export function readConfig(env) {
  if (env.CZ_CONFIG_FILE) {
    return JSON.parse(fs.readFileSync(env.CZ_CONFIG_FILE, 'utf8'));
  }
  return load() || {};
}

// Asks the questions and returns the commit message.
export async function run(env, prompts, importCommitlintLoad) {
  var config = readConfig(env);
  var options = buildOptions(config, env);
  await applyCommitlintConfig(options, config, env, importCommitlintLoad);
  var answers = await ask(buildQuestions(options), prompts);
  return formatCommit(answers, options);
}
