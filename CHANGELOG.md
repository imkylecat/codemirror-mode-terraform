# Changelog

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.0.3] - 2026-12-25

### Removed

- Types for the `template` and `sources` options.

### Fixed

- Type errors in projects that import the mode without the DOM types.

## [1.0.2] - 2026-12-24

### Added

- Highlighting and completion of set values, such as `destroy` in `when = destroy`.

### Changed

- Faster highlighting, mostly of long lines in heredocs.
- Nested blocks are only a `keyword` where Terraform allows them.
- Names in `ignore_changes` are now a `property`.
- Spaces that Terraform does not allow, such as non-breaking spaces, are now an `error`.

### Fixed

- `for` expressions in `{ }` that continue on another line.
- Comments between a name and `=`, and after `for`.
- Types in `convert`.
- Text highlighted as JSON after an empty heredoc in a template.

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

[1.0.3]: https://github.com/imkylecat/codemirror-mode-terraform/compare/1.0.2...1.0.3
[1.0.2]: https://github.com/imkylecat/codemirror-mode-terraform/compare/1.0.1...1.0.2
[1.0.1]: https://github.com/imkylecat/codemirror-mode-terraform/compare/1.0.0...1.0.1
[1.0.0]: https://github.com/imkylecat/codemirror-mode-terraform/releases/tag/1.0.0
