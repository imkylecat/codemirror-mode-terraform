# CodeMirror Mode Terraform

[![npm](https://img.shields.io/npm/dm/codemirror-mode-terraform.svg)](https://www.npmjs.com/package/codemirror-mode-terraform)

[Terraform](https://developer.hashicorp.com/terraform) and [HCL](https://github.com/hashicorp/hcl) syntax highlighting and indentation for [CodeMirror 5](https://codemirror.net/5/). CodeMirror 6 is not supported.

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

The mode also works with the `matchbrackets`, `closebrackets`, `comment`, `brace-fold` and `show-hint` addons.

- To complete names from other files, set `hintOptions: { sources: [text] }`.
- To highlight the language inside heredocs, such as `<<YAML`, load its CodeMirror mode.
- For template files, set `mode: { name: "terraform", template: "yaml" }`, or `template: true` for plain text.

## Tokens

These are standard CodeMirror styles, so existing themes work. Each one becomes a `cm-` class, such as `cm-keyword`.

| Style        | Used for                                                                         |
| ------------ | -------------------------------------------------------------------------------- |
| `keyword`    | Terraform and top level blocks, and `for`, `in`, `if`, ...                       |
| `tag`        | Other nested blocks, such as `ingress`                                           |
| `atom`       | `true`, `false`, `null`                                                          |
| `type`       | Type constraints, resource types and provider names                              |
| `def`        | Block names, local values, `for` variables and `dynamic` iterators               |
| `property`   | Arguments, object keys and attributes                                            |
| `variable`   | Other identifiers                                                                |
| `variable-2` | References to `for` variables and `dynamic` iterators                            |
| `builtin`    | Functions, and `var`, `local`, `module`, `each`, ...                             |
| `number`     | Numbers                                                                          |
| `string`     | Strings and heredocs                                                             |
| `string-2`   | Escape sequences, `${ }` and `%{ }`                                              |
| `comment`    | Comments                                                                         |
| `operator`   | Operators                                                                        |
| `error`      | Malformed numbers, unknown escapes, and characters that Terraform does not allow |

## Development

This project uses [Bun](https://bun.sh).

```sh
bun install
bun run build  # Build to dist
bun run format # Format with oxfmt
```

For a demo, run the build and open `index.html` in a browser.
