# Changelog

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.0.1] - 2026-12-24

### Added

- Highlighting of `<<HCL` heredocs.
- Completion of `dynamic` in `data` and `ephemeral` blocks.

### Fixed

- Error when completing on the closing marker of a highlighted heredoc.
- Missing completions inside `${ }`, after an unclosed string and for names on lines without indentation.
- Resource completions in heredoc text.
- Loop variables in templates when the loop has a conditional.
- Indentation in strings inside heredocs.

## [1.0.0] - 2026-12-24

### Added

- Terraform and HCL highlighting.
- Auto indentation that matches `terraform fmt`.
- Completion of blocks, arguments, types, functions and names from the document.
- Heredoc folding, and highlighting of the language inside heredocs.
- Template files.
- Support for the bracket, comment, fold and hint addons.

[1.0.1]: https://github.com/imkylecat/codemirror-mode-terraform/compare/1.0.0...1.0.1
[1.0.0]: https://github.com/imkylecat/codemirror-mode-terraform/releases/tag/1.0.0
