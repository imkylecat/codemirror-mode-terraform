# CodeMirror Mode Terraform

[![npm](https://img.shields.io/npm/dm/codemirror-mode-terraform.svg)](https://www.npmjs.com/package/codemirror-mode-terraform)

[Terraform](https://developer.hashicorp.com/terraform) syntax highlighting and indentation for [CodeMirror 5](https://codemirror.net/5/). CodeMirror 6 is not supported.

Other [HCL](https://github.com/hashicorp/hcl) files, such as Nomad jobs and Packer templates, work too.

## Usage

```sh
npm install codemirror@5 codemirror-mode-terraform
```

```js
import CodeMirror from "codemirror";
import "codemirror/lib/codemirror.css";
import "codemirror-mode-terraform";

CodeMirror.fromTextArea(document.getElementById("code"), {
    mode: "terraform", // or "text/x-terraform" or "text/x-hcl"
    lineNumbers: true,
    indentUnit: 2, // CodeMirror defaults to 2, same as terraform fmt
});
```

The mode also works with the `matchbrackets`, `closebrackets`, `comment`, `continuecomment`, `foldcode`, `brace-fold`, `comment-fold` and `show-hint` addons. Heredocs fold without an extra addon.

### Completion

With the `show-hint` addon, completions depend on the cursor: blocks and arguments at the start of a line, types after `type =`, and names from the document after `var.`, `local.`, `data.` and so on. Provider schemas are not included, but arguments that the document already uses are.

To complete names from other files, pass their text as `sources`:

```js
hintOptions: { sources: [variablesFile, mainFile] },
```

### Heredocs

Heredocs are highlighted as another language if its CodeMirror mode is loaded. The language comes from the marker, such as `<<YAML` or `<<SH`, or from the first line, such as `#!/bin/bash`, `#cloud-config` or `{`.

```js
import "codemirror/mode/shell/shell";
import "codemirror/mode/yaml/yaml";
```

### Template files

For files that `templatefile` reads, use `text/x-terraform-template`, or name the language around the template:

```js
mode: { name: "terraform", template: "yaml" },
```

## Tokens

These are standard CodeMirror styles, so existing themes work. Each one becomes a `cm-` class, such as `cm-keyword`.

| Style        | Used for                                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------------------------- |
| `keyword`    | Terraform blocks such as `resource` and `lifecycle`, other top level blocks, and `for`, `in`, `if`, ...     |
| `tag`        | Other nested blocks, such as `ingress`                                                                      |
| `atom`       | `true`, `false`, `null`                                                                                     |
| `type`       | Type constraints, resource types and provider names                                                         |
| `def`        | Block names, local values, `for` variables and `dynamic` iterators                                          |
| `property`   | Arguments, object keys and attributes                                                                       |
| `variable`   | Other identifiers                                                                                           |
| `variable-2` | References to `for` variables and `dynamic` iterators                                                       |
| `builtin`    | Functions, and `var`, `local`, `module`, `each`, ...                                                        |
| `number`     | Numbers                                                                                                     |
| `string`     | Strings and heredocs                                                                                        |
| `string-2`   | Escape sequences, and the `${ }` and `%{ }` around template expressions                                     |
| `comment`    | Comments                                                                                                    |
| `operator`   | Operators                                                                                                   |
| `error`      | Malformed numbers, unknown escapes, unmatched closing brackets and characters that Terraform does not allow |

## Development

This project uses [Bun](https://bun.sh).

```sh
bun install
bun run build  # Build to dist
bun run format # Format with oxfmt
```

For a demo, run the build and open `index.html` in a browser.
