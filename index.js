import commitizen from 'commitizen';
import engine from './engine.js';
import { applyCommitlintConfig, buildOptions } from './options.js';

var config = commitizen.configLoader.load() || {};
var options = buildOptions(config, process.env);

// Not awaited: no top-level await, so CommonJS can still require() this module
// (commitizen loads adapters with require()). The commitlint config is applied
// while the user answers the first prompts, as before.
applyCommitlintConfig(options, config, process.env, function () {
  return import('@commitlint/load');
});

var adapter = engine(options);

export var prompter = adapter.prompter;
export default adapter;

// Lets CommonJS code keep getting `{ prompter }` from
// `require('cz-conventional-changelog')`, as before.
export { adapter as 'module.exports' };
