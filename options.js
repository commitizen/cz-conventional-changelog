import conventionalCommitTypes from 'conventional-commit-types' with { type: 'json' };

// Builds the adapter options from the commitizen config and the environment.
// Environment variables win over the config.
export function buildOptions(config, env) {
  return {
    types: config.types || conventionalCommitTypes.types,
    defaultType: env.CZ_TYPE || config.defaultType,
    defaultScope: env.CZ_SCOPE || config.defaultScope,
    defaultSubject: env.CZ_SUBJECT || config.defaultSubject,
    defaultBody: env.CZ_BODY || config.defaultBody,
    defaultIssues: env.CZ_ISSUES || config.defaultIssues,
    disableScopeLowerCase:
      env.DISABLE_SCOPE_LOWERCASE || config.disableScopeLowerCase,
    disableSubjectLowerCase:
      env.DISABLE_SUBJECT_LOWERCASE || config.disableSubjectLowerCase,
    maxHeaderWidth:
      (env.CZ_MAX_HEADER_WIDTH && parseInt(env.CZ_MAX_HEADER_WIDTH)) ||
      config.maxHeaderWidth ||
      100,
    maxLineWidth:
      (env.CZ_MAX_LINE_WIDTH && parseInt(env.CZ_MAX_LINE_WIDTH)) ||
      config.maxLineWidth ||
      100,
  };
}

// Uses header-max-length from the project's commitlint config as
// options.maxHeaderWidth, unless the environment or commitizen config sets it.
// `importCommitlintLoad` resolves to the @commitlint/load module, which is an
// optional dependency.
//
// Reading the commitlint config is best effort: the returned promise always
// resolves, and a missing package or an invalid config leaves options as they
// are.
export function applyCommitlintConfig(
  options,
  config,
  env,
  importCommitlintLoad,
) {
  return Promise.resolve()
    .then(importCommitlintLoad)
    .then(function (commitlintLoad) {
      // @commitlint/load 19+ is ESM with a default export. Older CommonJS
      // versions exported the function itself, or { default: load }.
      var load = commitlintLoad.default;
      if (typeof load !== 'function') {
        load = load.default;
      }
      return load();
    })
    .then(function (clConfig) {
      var rule = clConfig.rules && clConfig.rules['header-max-length'];
      if (
        typeof rule === 'object' &&
        rule.length >= 3 &&
        !env.CZ_MAX_HEADER_WIDTH &&
        !config.maxHeaderWidth
      ) {
        options.maxHeaderWidth = rule[2];
      }
    })
    .catch(function () {});
}
