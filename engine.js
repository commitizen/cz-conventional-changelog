import { styleText } from 'node:util';
import wrap from 'word-wrap';

var filter = function (array) {
  return array.filter(function (x) {
    return x;
  });
};

var headerLength = function (answers) {
  return (
    answers.type.length + 2 + (answers.scope ? answers.scope.length + 2 : 0)
  );
};

var maxSummaryLength = function (options, answers) {
  return options.maxHeaderWidth - headerLength(answers);
};

// True when the subject starts with two capital letters, such as an acronym
// ("XML", "API"), whose case should be kept.
var startsWithAcronym = function (subject) {
  return /^\p{Lu}\p{Lu}/u.test(subject);
};

var filterSubject = function (subject, disableSubjectLowerCase) {
  subject = subject.trim();
  if (
    !disableSubjectLowerCase &&
    subject.charAt(0).toLowerCase() !== subject.charAt(0) &&
    !startsWithAcronym(subject)
  ) {
    subject =
      subject.charAt(0).toLowerCase() + subject.slice(1, subject.length);
  }
  while (subject.endsWith('.')) {
    subject = subject.slice(0, subject.length - 1);
  }
  return subject;
};

// The questions the adapter asks, in the Inquirer.js 8 format. The legacy
// prompter passes them to commitizen's inquirer; the protocol program
// (protocol.js) asks them with @inquirer/prompts.
export function buildQuestions(options) {
  var types = options.types;

  var keys = Object.keys(types);
  var length =
    keys.reduce(function (max, key) {
      return Math.max(max, key.length);
    }, 0) + 1;
  var choices = keys.map(function (key) {
    return {
      name: (key + ':').padEnd(length) + ' ' + types[key].description,
      value: key,
    };
  });

  return [
    {
      type: 'list',
      name: 'type',
      message: "Select the type of change that you're committing:",
      choices: choices,
      default: options.defaultType,
    },
    {
      type: 'input',
      name: 'scope',
      message:
        'What is the scope of this change (e.g. component or file name): (press enter to skip)',
      default: options.defaultScope,
      filter: function (value) {
        return options.disableScopeLowerCase
          ? value.trim()
          : value.trim().toLowerCase();
      },
    },
    {
      type: 'input',
      name: 'subject',
      message: function (answers) {
        return (
          'Write a short, imperative tense description of the change (max ' +
          maxSummaryLength(options, answers) +
          ' chars):\n'
        );
      },
      default: options.defaultSubject,
      validate: function (subject, answers) {
        var filteredSubject = filterSubject(
          subject,
          options.disableSubjectLowerCase,
        );
        return filteredSubject.length == 0
          ? 'subject is required'
          : filteredSubject.length <= maxSummaryLength(options, answers)
            ? true
            : 'Subject length must be less than or equal to ' +
              maxSummaryLength(options, answers) +
              ' characters. Current length is ' +
              filteredSubject.length +
              ' characters.';
      },
      transformer: function (subject, answers) {
        var filteredSubject = filterSubject(
          subject,
          options.disableSubjectLowerCase,
        );
        var color =
          filteredSubject.length <= maxSummaryLength(options, answers)
            ? 'green'
            : 'red';
        return styleText(color, '(' + filteredSubject.length + ') ' + subject);
      },
      filter: function (subject) {
        return filterSubject(subject, options.disableSubjectLowerCase);
      },
    },
    {
      type: 'input',
      name: 'body',
      message:
        'Provide a longer description of the change: (press enter to skip)\n',
      default: options.defaultBody,
    },
    {
      type: 'confirm',
      name: 'isBreaking',
      message: 'Are there any breaking changes?',
      default: false,
    },
    {
      type: 'input',
      name: 'breakingBody',
      default: '-',
      message:
        'A BREAKING CHANGE commit requires a body. Please enter a longer description of the commit itself:\n',
      when: function (answers) {
        return answers.isBreaking && !answers.body;
      },
      validate: function (breakingBody, answers) {
        return (
          breakingBody.trim().length > 0 ||
          'Body is required for BREAKING CHANGE'
        );
      },
    },
    {
      type: 'input',
      name: 'breaking',
      message: 'Describe the breaking changes:\n',
      when: function (answers) {
        return answers.isBreaking;
      },
    },

    {
      type: 'confirm',
      name: 'isIssueAffected',
      message: 'Does this change affect any open issues?',
      default: options.defaultIssues ? true : false,
    },
    {
      type: 'input',
      name: 'issuesBody',
      default: '-',
      message:
        'If issues are closed, the commit requires a body. Please enter a longer description of the commit itself:\n',
      when: function (answers) {
        return (
          answers.isIssueAffected && !answers.body && !answers.breakingBody
        );
      },
    },
    {
      type: 'input',
      name: 'issues',
      message: 'Add issue references (e.g. "fix #123", "re #123".):\n',
      when: function (answers) {
        return answers.isIssueAffected;
      },
      default: options.defaultIssues ? options.defaultIssues : undefined,
    },
  ];
}

// Builds the commit message from the answers to buildQuestions().
export function formatCommit(answers, options) {
  var wrapOptions = {
    trim: true,
    cut: false,
    newline: '\n',
    indent: '',
    width: options.maxLineWidth,
  };

  // parentheses are only needed when a scope is present
  var scope = answers.scope ? '(' + answers.scope + ')' : '';

  // Hard limit this line in the validate
  var head = answers.type + scope + ': ' + answers.subject;

  // Wrap these lines at options.maxLineWidth characters
  var body = answers.body ? wrap(answers.body, wrapOptions) : false;

  // Apply breaking change prefix, removing it if already present
  var breaking = answers.breaking ? answers.breaking.trim() : '';
  breaking = breaking
    ? 'BREAKING CHANGE: ' + breaking.replace(/^BREAKING CHANGE: /, '')
    : '';
  breaking = breaking ? wrap(breaking, wrapOptions) : false;

  var issues = answers.issues ? wrap(answers.issues, wrapOptions) : false;

  return filter([head, body, breaking, issues]).join('\n\n');
}

export default function engine(options) {
  return {
    // commitizen 5.0 and earlier call prompter(cz, commit) with cz being an
    // instance of Inquirer.js 8. commitizen 5.1 and later run protocol.js
    // instead (see "commitizenAdapter" in package.json).
    prompter: function (cz, commit) {
      cz.prompt(buildQuestions(options)).then(function (answers) {
        commit(formatCommit(answers, options));
      });
    },
  };
}

// Lets CommonJS code keep calling `require('cz-conventional-changelog/engine')(options)`.
export { engine as 'module.exports' };
