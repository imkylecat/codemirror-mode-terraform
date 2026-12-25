import CodeMirror, { type StringStream } from "codemirror";

declare module "codemirror" {
    // Missing from @types/codemirror
    function copyState<T>(mode: Mode<T>, state: T): T;

    interface ModeSpecOptions {
        /** Read the document as a template file, optionally of another mode. */
        template?: boolean | string | undefined;
    }

    interface ShowHintOptions {
        /** Text of other files to complete names from. */
        sources?: readonly string[] | undefined;
    }
}

type Style =
    | "atom"
    | "builtin"
    | "comment"
    | "def"
    | "error"
    | "keyword"
    | "number"
    | "operator"
    | "property"
    | "string"
    | "string error"
    | "string-2"
    | "tag"
    | "type"
    | "variable"
    | "variable-2"
    | null;

interface Context {
    readonly role:
        | "body"
        | "object"
        | "group"
        | "interpolation"
        | "quote"
        | "heredoc";
    readonly close: ")" | "]" | "}" | null;
    readonly depth: number;
    readonly block: string;
    readonly kind: string;
    readonly marker: string | null;
    readonly embeds: boolean;
    readonly loop: boolean;
    readonly vars: readonly string[];
    readonly pending: readonly string[];
    readonly prev: Context | null;
}

interface Inner {
    readonly mode: CodeMirror.Mode<unknown>;
    readonly state: unknown;
}

interface State {
    basecol: number;
    last: string;
    context: Context;
    levels: readonly number[];
    header: string | null;
    labels: readonly string[];
    attribute: string;
    comment: boolean;
    inner: Inner | null;
    sniff: boolean;
}

interface TerraformMode extends CodeMirror.Mode<State> {
    startState: (basecol?: number) => State;
    innerMode: (state: State) => Inner | undefined;
    electricInput: RegExp;
    closeBrackets: { pairs: string; explode: string };
    blockCommentContinue: string;
    fold: string[];
}

function wordSets(lists: Record<string, string>) {
    return new Map<string, ReadonlySet<string>>(
        Object.entries(lists).map(([key, words]) => [
            key,
            new Set(words.split(" ")),
        ]),
    );
}

const TYPED_BLOCKS = new Set(
    (
        "action backend data ephemeral list mock_data mock_provider " +
        "mock_resource provider provider_meta provisioner resource source"
    ).split(" "),
);
const KEYWORDS = new Set("for in if else endif endfor".split(" "));
const ATOMS = new Set("true false null".split(" "));
const TYPES = new Set(
    "any bool list map number object optional set string tuple".split(" "),
);
const ROOTS = new Set(
    (
        "action attr build count data dependency each ephemeral feature include " +
        "list local meta module node path resource run self source terraform var"
    ).split(" "),
);
const FUNCTIONS = (
    "abs abspath alltrue anytrue base64decode base64encode base64gzip " +
    "base64sha256 base64sha512 basename bcrypt can ceil chomp chunklist " +
    "cidrhost cidrnetmask cidrsubnet cidrsubnets coalesce coalescelist " +
    "compact concat contains convert csvdecode dirname distinct element " +
    "endswith ephemeralasnull file filebase64 filebase64sha256 " +
    "filebase64sha512 fileexists filemd5 fileset filesha1 filesha256 " +
    "filesha512 flatten floor format formatdate formatlist indent index " +
    "issensitive join jsondecode jsonencode keys length log lookup lower " +
    "matchkeys max md5 merge min nonsensitive one parseint pathexpand " +
    "plantimestamp pow range regex regexall replace reverse rsadecrypt " +
    "sensitive setintersection setproduct setsubtract setunion sha1 sha256 " +
    "sha512 signum slice sort split startswith strcontains strrev substr " +
    "sum templatefile templatestring textdecodebase64 textencodebase64 " +
    "timeadd timecmp timestamp title tobool tolist tomap tonumber toset " +
    "tostring transpose trim trimprefix trimspace trimsuffix try upper " +
    "urlencode uuid uuidv5 values yamldecode yamlencode zipmap"
).split(" ");
const CONDITION = "condition error_message";
const OVERRIDE = "target values override_during";
const MOCK = "defaults override_during";
const RESOURCE = "count depends_on dynamic for_each lifecycle provider";
const MEMBERS = wordSets({
    "":
        "action check data ephemeral import list locals mock_provider module " +
        "moved output provider removed resource run terraform variable",
    action: "config count for_each provider",
    action_trigger: "actions condition events",
    assert: CONDITION,
    check: "assert data",
    connection: "host password port private_key timeout type user",
    data: RESOURCE,
    dynamic: "content for_each iterator labels",
    ephemeral: RESOURCE,
    import: "for_each id identity provider to",
    lifecycle:
        "action_trigger create_before_destroy destroy ignore_changes " +
        "postcondition precondition prevent_destroy replace_triggered_by",
    mock_data: MOCK,
    mock_provider:
        "alias mock_data mock_resource override_data override_during " +
        "override_module override_resource source",
    mock_resource: MOCK,
    module: "count depends_on for_each providers source version",
    moved: "from to",
    output:
        "depends_on deprecated description ephemeral precondition sensitive " +
        "type value",
    override_data: OVERRIDE,
    override_module: "target outputs override_during",
    override_resource: OVERRIDE,
    plan_options: "mode refresh replace target",
    postcondition: CONDITION,
    precondition: CONDITION,
    provider: "alias",
    provisioner: "command connection on_failure when",
    removed: "from lifecycle provisioner",
    resource: `${RESOURCE} connection provisioner`,
    run:
        "assert command expect_failures module override_data override_module " +
        "override_resource parallel plan_options providers state_key variables",
    terraform:
        "backend cloud provider_meta required_providers required_version",
    validation: CONDITION,
    variable:
        "const default deprecated description ephemeral nullable sensitive " +
        "type validation",
});
// The words that Terraform allows as the value of an argument
const VALUES = wordSets({
    "action_trigger.events":
        "after_create after_destroy after_update before_create before_destroy " +
        "before_update",
    "lifecycle.ignore_changes": "all",
    "plan_options.mode": "normal refresh-only",
    "provisioner.on_failure": "continue fail",
    "provisioner.when": "create destroy",
    "run.command": "apply plan",
    override_during: "apply plan",
});
const LANGUAGES = new Map(
    Object.entries({
        bash: "shell",
        hcl: "terraform",
        html: "htmlmixed",
        ini: "properties",
        js: "javascript",
        json: "application/json",
        node: "javascript",
        py: "python",
        sh: "shell",
        sql: "text/x-sql",
        yml: "yaml",
        zsh: "shell",
    }),
);
const IDENTIFIER = /^[\p{ID_Start}_][\p{ID_Continue}-]*/u;
// What follows a word, after any space and comments
const AHEAD =
    /^(?:\s|\/\*.*?\*\/)*(::|=(?![=>])|:(?![=>])|\.(?!\.)|[("{\p{ID_Start}_])?/u;

function nest(levels: readonly number[], depth: number): readonly number[] {
    if (levels.at(-1) === depth) return levels;
    return [...levels.filter((level) => level < depth), depth];
}

function pushContext(state: State, props: Partial<Context>): void {
    const { context } = state;
    state.context = {
        ...context,
        close: null,
        depth: context.depth + (props.close && !context.marker ? 1 : 0),
        embeds: false,
        loop: false,
        pending: [],
        prev: context,
        ...props,
    };
}

function popTemplate(state: State): void {
    let { context } = state;
    while (context.loop) context = context.prev!;
    if (context.embeds) {
        state.inner = null;
        state.sniff = false;
    }
    state.context = context.prev!;
}

function declare(state: State, ...names: readonly string[]): void {
    state.context = {
        ...state.context,
        vars: [...state.context.vars, ...names],
    };
}

function embed(
    state: State,
    config: CodeMirror.EditorConfiguration,
    language: string,
): void {
    const name = language.toLowerCase();
    // CodeMirror would look up inherited names such as constructor
    if (name in {}) return;
    const mode = CodeMirror.getMode(config, LANGUAGES.get(name) ?? name);
    if (mode.name !== "null")
        state.inner = { mode, state: CodeMirror.startState(mode) };
}

function startLine(state: State): void {
    if (state.context.role === "quote") popTemplate(state);
    const { role, depth } = state.context;
    state.levels = nest(state.levels, depth);
    if (role === "body" || role === "object") state.last = "\n";
    state.header = null;
}

function tokenTemplate(
    stream: StringStream,
    state: State,
    config: CodeMirror.EditorConfiguration,
): string | null {
    const { role, marker, embeds } = state.context;
    const isHeredoc = role === "heredoc";

    if (
        isHeredoc
            ? stream.sol() && stream.string.trim() === marker
            : stream.eat('"')
    ) {
        if (isHeredoc) stream.skipToEnd();
        popTemplate(state);
        state.last = "value";
        return "string";
    }
    if (!isHeredoc && stream.eat("\\")) {
        if (stream.match(/^(?:[nrt"\\]|u[\da-fA-F]{4}|U[\da-fA-F]{8})/))
            return "string-2";
        stream.next();
        return "string error";
    }

    if (embeds && state.sniff) {
        state.sniff = false;
        const hint = stream.string.match(
            /^\s*(?:#!\S*\/(?:env\s+(?:-S\s+)?)?([a-z]+)|#(cloud)-config|[{[]\s*$)/,
        );
        if (hint && !state.inner)
            embed(state, config, hint[1] ?? (hint[2] ? "yaml" : "json"));
    }

    if (stream.match(/^(?:\$\$|%%)\{/)) return "string-2";
    if (stream.match(/^[$%]\{~?/)) {
        state.last = stream.current().slice(0, 2);
        pushContext(state, { role: "interpolation", close: "}" });
        return "string-2";
    }

    if (embeds && state.inner) {
        // Hide the next template expression from the embedded mode
        const line = stream.string;
        for (const start of ["${", "%{"]) {
            const end = stream.string.indexOf(start, stream.pos);
            if (end < 0) continue;
            const isEscape = line[end - 1] === start[0];
            stream.string = line.slice(0, isEscape ? end - 1 : end);
        }
        const style = state.inner.mode.token!(stream, state.inner.state);
        stream.string = line;
        return style;
    }
    stream.match(
        isHeredoc
            ? /^(?:[^$%]|\$(?!\$?\{)|%(?!%?\{))+/
            : /^(?:[^"\\$%]|\$(?!\$?\{)|%(?!%?\{))+/,
    );
    return "string";
}

function tokenLabel(state: State, label: string): Style {
    const isType = state.last === "header" && TYPED_BLOCKS.has(state.header!);
    state.last = "label";
    state.labels = [...state.labels, label];
    return isType ? "type" : "def";
}

function valuesOf({ attribute, context }: State) {
    return VALUES.get(`${context.block}.${attribute}`) ?? VALUES.get(attribute);
}

function tokenWord(stream: StringStream, state: State, word: string): Style {
    const { last, context, header } = state;
    if (header !== null) return tokenLabel(state, word);

    state.last = "value";
    if (last === ".") return "property";
    if (last === "typeDot") return "type";

    const next = (stream.match(AHEAD, false) as RegExpMatchArray)[1];
    const isItem = context.role === "object" && /^[\n{,]$/.test(last);

    if (context.role === "body" && (last === "\n" || last === "{")) {
        if (next === "=") {
            state.attribute = word;
            return context.block === "locals" ? "def" : "property";
        }
        state.header = word;
        state.labels = [];
        state.last = "header";
        const isBlock = next !== undefined && /["{\p{ID_Start}_]/u.test(next);
        const isKnown =
            word === "dynamic" || MEMBERS.get(context.block)?.has(word);
        if (!context.prev ? isBlock || isKnown : isBlock && isKnown)
            return "keyword";
        return isBlock ? "tag" : "variable";
    }
    if (isItem && (next === "=" || next === ":")) return "property";

    if (last === "for") {
        state.context = { ...context, pending: [...context.pending, word] };
        state.last = "forName";
        return "def";
    }
    if (
        KEYWORDS.has(word) &&
        (last === "%{" ||
            (word === "for" && (isItem || last === "[")) ||
            (word === "in" && last === "forName") ||
            (word === "if" && last === "value"))
    ) {
        if (word === "endfor" && context.prev?.loop)
            state.context = { ...context, prev: context.prev.prev };
        // Unlike an object, a for expression can continue on any line
        if (isItem) state.context = { ...context, role: "group" };
        state.last = word;
        return "keyword";
    }
    if (
        last === "=" &&
        context.block === "dynamic" &&
        context.role === "body" &&
        state.attribute === "iterator"
    ) {
        declare(state, word);
        return "def";
    }
    if (context.block === "lifecycle" && state.attribute === "ignore_changes")
        return word === "all" ? "atom" : "property";

    if (last === "::") return next === "::" ? "type" : "builtin";
    if (next === "::") return "builtin";
    if (context.vars.includes(word)) return "variable-2";
    if (ATOMS.has(word)) return "atom";
    if (next === ".") {
        if (!ROOTS.has(word)) return "type";
        if (TYPED_BLOCKS.has(word)) state.last = "typeRoot";
        return "builtin";
    }
    if (TYPES.has(word)) return "type";
    // HCL has no user defined functions, so every call is a builtin
    if (next === "(") return "builtin";
    return valuesOf(state)?.has(word) ? "atom" : "variable";
}

function tokenComment(stream: StringStream, state: State): Style {
    state.comment = !stream.match(/^.*?\*\//);
    if (state.comment) stream.skipToEnd();
    return "comment";
}

function token(
    stream: StringStream,
    state: State,
    config: CodeMirror.EditorConfiguration,
): string | null {
    if (stream.sol()) startLine(state);

    const { last, context, header } = state;

    if (context.role === "quote" || context.role === "heredoc")
        return tokenTemplate(stream, state, config);
    if (state.comment) return tokenComment(stream, state);
    // Terraform does not allow other kinds of space
    if (stream.match(/^[ \t\ufeff]+/)) return null;

    const word = stream.match(IDENTIFIER);
    if (word) return tokenWord(stream, state, word[0]);

    if (stream.match("/*")) return tokenComment(stream, state);
    if (stream.match(/^(?:#|\/\/)/)) {
        stream.skipToEnd();
        return "comment";
    }
    if (header !== null) {
        const label = stream.match(/^"((?:[^"\\]|\\.)*)"?/);
        if (label) return tokenLabel(state, label[1] ?? "");
    }
    if (stream.eat('"')) {
        pushContext(state, { role: "quote" });
        return "string";
    }
    const heredoc = stream.match(/^<<-?([\p{ID_Start}_][\p{ID_Continue}-]*)/u);
    if (heredoc) {
        stream.skipToEnd();
        const marker = heredoc[1]!;
        const embeds = !state.inner;
        pushContext(state, { role: "heredoc", marker, embeds });
        if (embeds) {
            state.sniff = true;
            embed(state, config, marker);
        }
        return "string";
    }

    if (
        stream.match(
            last === "."
                ? /^\d+/
                : /^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?(?![\p{ID_Continue}]|\.\d)/u,
        )
    ) {
        state.last = "value";
        return "number";
    }
    if (stream.match(/^\d[\p{ID_Continue}]*/u)) {
        state.last = "value";
        return "error";
    }

    if (stream.match("::")) {
        state.last = "::";
        return "operator";
    }
    if (stream.match(/^(?:\.\.\.|&&|\|\||=>|[=!<>]=|[=!<>+\-*/%?])/)) {
        state.last = /^[.*]/.test(stream.current()) ? "value" : "=";
        return "operator";
    }

    const ch = stream.next();
    switch (ch) {
        case "(":
        case "[":
            pushContext(state, {
                role: "group",
                close: ch === "(" ? ")" : "]",
            });
            state.last = ch;
            return null;

        case "{":
            state.header = null;
            state.last = ch;
            if (header === null) {
                pushContext(state, { role: "object", close: "}" });
                return null;
            }
            const [label = header] = state.labels;
            const isTyped = header === "dynamic" || TYPED_BLOCKS.has(header);
            pushContext(state, {
                role: "body",
                close: "}",
                block: header,
                kind:
                    header === "content"
                        ? context.kind
                        : isTyped
                          ? label
                          : header,
            });
            if (header === "dynamic") declare(state, label);
            return null;

        case "~":
            return context.role === "interpolation" && stream.peek() === "}"
                ? "string-2"
                : "error";

        case ")":
        case "]":
        case "}": {
            let opener = context;
            while (
                opener.prev &&
                opener.close !== ch &&
                opener.role !== "interpolation"
            )
                opener = opener.prev;
            if (!opener.prev || opener.close !== ch) return "error";
            state.context = opener.prev;
            state.last = "value";
            if (opener.role !== "interpolation") return null;
            if (opener.pending.length) {
                const { embeds } = opener.prev;
                pushContext(state, { embeds, loop: true });
                declare(state, ...opener.pending);
            }
            return "string-2";
        }

        case ".":
            state.last = last === "typeRoot" ? "typeDot" : ch;
            return null;

        case ",":
            state.last = last === "forName" ? "for" : ch;
            return null;

        case ":":
            if (context.role !== "interpolation") {
                declare(state, ...context.pending);
                state.context = { ...state.context, pending: [] };
            }
            state.last = ch;
            return null;

        default:
            return "error";
    }
}

function collectNames(
    mode: CodeMirror.Mode<State>,
    sources: readonly string[],
): Map<string, Set<string>> {
    const names = new Map<string, Set<string>>();
    const add = (path: string, ...words: string[]) => {
        const known = names.get(path) ?? new Set();
        for (const word of words) known.add(word);
        names.set(path, known);
    };

    add("path", "cwd", "module", "root");
    add("each", "key", "value");
    add("count", "index");
    add("terraform", "applying", "workspace");

    for (const source of sources) {
        const state = CodeMirror.startState(mode) as State;
        for (const line of source.split("\n")) {
            const stream = new CodeMirror.StringStream(line);
            while (!stream.eol()) {
                if (stream.sol()) startLine(state);
                const { last, context } = state;
                const style = mode.token!(stream, state);
                const word = stream.current();
                stream.start = stream.pos;

                const isStatement =
                    context.role === "body" && (last === "\n" || last === "{");
                if (
                    isStatement &&
                    context.block !== "dynamic" &&
                    /^(?:keyword|tag|property)$/.test(style!)
                )
                    add(`{${context.kind}`, word);
                if (style === "def" && isStatement) add("local", word);
                if (style === "def" && last === "=") add(word, "key", "value");
                if (state.last !== "label" || !style) continue;

                const { header, labels } = state;
                const [label = "", name] = labels;
                if (header === "variable") add("var", label);
                else if (header === "dynamic") add(label, "key", "value");
                else if (TYPED_BLOCKS.has(header!)) {
                    add(header!, label);
                    if (name) add(`${header}.${label}`, name);
                    if (name && header === "resource") add(label, name);
                } else if (labels.length === 1) add(header!, label);
            }
        }
    }
    return names;
}

function hint(cm: CodeMirror.Editor, options?: CodeMirror.ShowHintOptions) {
    const { line, ch } = cm.getCursor();
    const text = cm.getLine(line).slice(0, ch);
    const word = text.match(/[\p{ID_Continue}-]*$/u)![0];
    const from = CodeMirror.Pos(line, ch - word.length);
    const before = cm.getTokenAt(from, true);
    const inner = CodeMirror.innerMode(cm.getMode(), before.state);
    // The line can start in another mode, such as at the end of a heredoc
    if (inner.mode.name !== "terraform") return;

    const state: State = { ...inner.state };
    if (from.ch === 0) startLine(state);
    const { last, context, header } = state;
    const label = header !== null && text.match(/^\s*([\w-]+)\s+"[\w-]*$/)?.[1];
    if (
        state.comment ||
        /^(?:quote|heredoc)$/.test(context.role) ||
        (!label && /^(?:comment|string)$/.test(before.type ?? ""))
    )
        return;

    const names = collectNames(inner.mode, [
        ...(options?.sources ?? []),
        cm.getValue(),
    ]);
    let words: Iterable<string> = [];

    if (label) {
        if (TYPED_BLOCKS.has(label)) words = names.get(label) ?? [];
    } else if (last === "." || last === "typeDot") {
        const path = text
            .replace(/\[[^[\]]*\]/g, "")
            .match(/([\p{ID_Continue}-]+(?:\.[\p{ID_Continue}-]+)*)\.[^.]*$/u);
        const parts = path?.[1]?.split(".") ?? [];
        words =
            names.get(parts.join(".")) ??
            (parts[0] === "module" ? [] : names.get(`{${parts.at(-2)}`)) ??
            [];
    } else if (header !== null) {
        return;
    } else if (context.role === "body" && (last === "\n" || last === "{")) {
        words = [
            ...(MEMBERS.get(context.block) ?? []),
            ...(names.get(`{${context.kind}`) ?? []),
        ];
    } else if (
        state.attribute === "type" &&
        /^(?:variable|output)$/.test(context.block)
    ) {
        words = TYPES;
    } else if (valuesOf(state)) {
        words = valuesOf(state)!;
    } else {
        words = [
            ...context.vars,
            ...ROOTS,
            ...(names.get("resource") ?? []),
            ...ATOMS,
            "for",
            ...FUNCTIONS,
        ];
    }

    return {
        list: [...new Set(words)].filter(
            (name) => name.startsWith(word) && name !== word,
        ),
        from,
        to: CodeMirror.Pos(line, ch),
    };
}

function foldHeredoc(cm: CodeMirror.Editor, { line }: CodeMirror.Position) {
    const text = cm.getLine(line);
    const marker = text.match(/<<-?([\p{ID_Continue}-]+)\s*$/u)?.[1];
    const token = cm.getTokenAt(CodeMirror.Pos(line, text.length));
    if (!marker || !token.string.startsWith("<<")) return;

    for (let end = line + 1; end <= cm.lastLine(); end++) {
        const closing = cm.getLine(end);
        if (closing.trim() === marker)
            return {
                from: CodeMirror.Pos(line, text.length),
                to: CodeMirror.Pos(end, closing.indexOf(marker)),
            };
    }
}

CodeMirror.defineMode(
    "terraform",
    (config, { template }: CodeMirror.ModeSpecOptions): TerraformMode => ({
        startState: (basecol = 0) => {
            const state: State = {
                basecol,
                last: "\n",
                context: {
                    role: template ? "heredoc" : "body",
                    close: null,
                    depth: 0,
                    block: "",
                    kind: "",
                    // No line can end a template file, as lines are trimmed
                    marker: template ? "\n" : null,
                    embeds: !!template,
                    loop: false,
                    vars: [],
                    pending: [],
                    prev: null,
                },
                levels: [0],
                header: null,
                labels: [],
                attribute: "",
                comment: false,
                inner: null,
                sniff: true,
            };
            if (typeof template === "string") embed(state, config, template);
            return state;
        },

        copyState: (state) => ({
            ...state,
            inner: state.inner && {
                mode: state.inner.mode,
                state: CodeMirror.copyState(
                    state.inner.mode,
                    state.inner.state,
                ),
            },
        }),

        token: (stream, state) => token(stream, state, config),

        blankLine({ context, inner }) {
            if (context.embeds) inner?.mode.blankLine?.(inner.state);
        },

        innerMode: ({ context, inner }) =>
            context.embeds && inner ? inner : undefined,

        indent(state, textAfter) {
            if (state.comment || state.context.marker)
                return CodeMirror.Pass as unknown as number;

            // Like terraform fmt, dedent only when the line closes more than it opens
            const line = { ...state };
            const stream = new CodeMirror.StringStream(textAfter);
            while (!stream.eol()) {
                token(stream, line, config);
                stream.start = stream.pos;
            }
            const { depth } = state.context;
            const levels = nest(
                nest(state.levels, depth),
                Math.min(depth, line.context.depth),
            );
            return (
                state.basecol + (config.indentUnit || 2) * (levels.length - 1)
            );
        },

        electricInput: /^\s*[)\]}]+$/,
        closeBrackets: { pairs: '()[]{}""', explode: "()[]{}" },
        lineComment: "#",
        blockCommentStart: "/*",
        blockCommentEnd: "*/",
        blockCommentContinue: " * ",
        fold: ["brace", "heredoc"],
    }),
);

CodeMirror.registerHelper("fold", "heredoc", foldHeredoc);
CodeMirror.registerHelper("hint", "terraform", hint);
CodeMirror.registerHelper("hintWords", "terraform", [
    ...new Set([
        ...[...MEMBERS.values()].flatMap((words) => [...words]),
        ...KEYWORDS,
        ...ATOMS,
        ...TYPES,
        ...ROOTS,
        ...FUNCTIONS,
    ]),
]);
CodeMirror.registerHelper("wordChars", "terraform", /[\w-]/);

CodeMirror.defineMIME("text/x-hcl", "terraform");
CodeMirror.defineMIME("text/x-terraform", "terraform");
CodeMirror.defineMIME("text/x-terraform-template", {
    name: "terraform",
    template: true,
});
