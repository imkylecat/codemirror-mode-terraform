import CodeMirror, { type StringStream } from "codemirror";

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
    readonly marker: string | null;
    readonly vars: readonly string[];
    readonly pending: readonly string[];
    readonly prev: Context | null;
}

interface State {
    basecol: number;
    last: string;
    context: Context;
    levels: readonly number[];
    header: string | null;
    label: string;
    attribute: string;
    comment: boolean;
}

interface TerraformMode extends CodeMirror.Mode<State> {
    startState: (basecol?: number) => State;
    electricInput: RegExp;
    closeBrackets: string;
    fold: string;
}

const BLOCKS = new Set(
    (
        "action action_trigger assert backend check cloud connection content " +
        "data dynamic ephemeral import lifecycle list locals mock_data " +
        "mock_provider mock_resource module moved output override_data " +
        "override_module override_resource plan_options postcondition " +
        "precondition provider provider_meta provisioner removed " +
        "required_providers resource run terraform validation variable variables"
    ).split(" "),
);
const TYPED_BLOCKS = new Set(
    (
        "action backend data ephemeral list mock_data mock_provider " +
        "mock_resource provider provider_meta provisioner resource"
    ).split(" "),
);
const KEYWORDS = new Set("for in if else endif endfor".split(" "));
const ATOMS = new Set("true false null".split(" "));
const TYPES = new Set(
    "any bool list map number object optional set string tuple".split(" "),
);
const ROOTS = new Set(
    (
        "action count data each ephemeral list local module path resource run " +
        "self terraform var"
    ).split(" "),
);
const FUNCTIONS = new Set(
    (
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
    ).split(" "),
);
const IDENTIFIER = /^[\p{ID_Start}_][\p{ID_Continue}-]*/u;
const LABEL_AHEAD = /^\s*["{\p{ID_Start}_]/u;

function nest(levels: readonly number[], depth: number): readonly number[] {
    return [...levels.filter((level) => level < depth), depth];
}

function pushContext(state: State, props: Partial<Context>): void {
    const { context } = state;
    state.context = {
        ...context,
        close: null,
        depth: context.depth + (props.close && !context.marker ? 1 : 0),
        pending: [],
        prev: context,
        ...props,
    };
}

function declare(state: State, name: string): void {
    state.context = { ...state.context, vars: [...state.context.vars, name] };
}

function tokenTemplate(stream: StringStream, state: State): Style {
    const { marker, prev } = state.context;

    if (
        marker
            ? stream.sol() && stream.string.trim() === marker
            : stream.eat('"')
    ) {
        if (marker) stream.skipToEnd();
        state.context = prev!;
        state.last = "value";
        return "string";
    }
    if (!marker && stream.eat("\\")) {
        if (stream.match(/^(?:[nrt"\\]|u[\da-fA-F]{4}|U[\da-fA-F]{8})/))
            return "string-2";
        stream.next();
        return "string error";
    }
    if (stream.match(/^(?:\$\$|%%)\{/)) return "string-2";
    if (stream.match(/^[$%]\{~?/)) {
        state.last = stream.current().slice(0, 2);
        pushContext(state, { role: "interpolation", close: "}" });
        return "string-2";
    }
    stream.match(
        marker
            ? /^(?:[^$%]|\$(?!\$?\{)|%(?!%?\{))+/
            : /^(?:[^"\\$%]|\$(?!\$?\{)|%(?!%?\{))+/,
    );
    return "string";
}

function tokenWord(stream: StringStream, state: State, word: string): Style {
    const { last, context, header } = state;
    const isStatement =
        context.role === "body" && (last === "\n" || last === "{");
    const isItem = context.role === "object" && /^[\n{,]$/.test(last);

    state.last = "value";
    if (last === "." || last === "typeDot")
        return last === "." ? "property" : "type";

    if (isStatement) {
        if (stream.match(/^\s*=(?![=>])/, false)) {
            state.attribute = word;
            return context.block === "locals" ? "def" : "property";
        }
        state.header = word;
        state.last = "header";
        if (BLOCKS.has(word)) return "keyword";
        return stream.match(LABEL_AHEAD, false) ? "tag" : "variable";
    }
    if (isItem && stream.match(/^\s*[=:](?![=>:])/, false)) return "property";
    if (header !== null) {
        state.last = "label";
        state.label = word;
        return last === "header" && TYPED_BLOCKS.has(header) ? "type" : "def";
    }

    if (last === "for") {
        state.context = { ...context, pending: [...context.pending, word] };
        state.last = "forName";
        return "def";
    }
    if (
        KEYWORDS.has(word) &&
        (last === "%{" ||
            (word === "for" &&
                (isItem || last === "[") &&
                stream.match(/^\s+[\p{ID_Start}_]/u, false)) ||
            (word === "in" && last === "forName") ||
            (word === "if" && /^(?:value|\n)$/.test(last)))
    ) {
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

    if (last === "::")
        return stream.match(/^\s*::/, false) ? "type" : "builtin";
    if (stream.match(/^\s*::/, false)) return "builtin";
    if (context.vars.includes(word)) return "variable-2";
    if (ATOMS.has(word)) return "atom";
    if (
        TYPES.has(word) &&
        state.attribute === "type" &&
        /^(?:variable|output)$/.test(context.block)
    )
        return "type";
    if (stream.match(/^\s*\(/, false))
        return FUNCTIONS.has(word) ? "builtin" : "variable";
    if (stream.match(/^\s*\.(?!\.)/, false)) {
        if (!ROOTS.has(word)) return "type";
        if (/^(?:action|data|ephemeral|list|resource)$/.test(word))
            state.last = "typeRoot";
        return "builtin";
    }
    return "variable";
}

function token(stream: StringStream, state: State): Style {
    if (stream.sol()) {
        if (state.context.role === "quote") state.context = state.context.prev!;
        state.levels = nest(state.levels, state.context.depth);
        if (/^(?:body|object)$/.test(state.context.role)) state.last = "\n";
        state.header = null;
    }

    const { last, context, header } = state;

    if (context.role === "quote" || context.role === "heredoc")
        return tokenTemplate(stream, state);
    if (state.comment || stream.match("/*")) {
        state.comment = !stream.match(/^.*?\*\//);
        if (state.comment) stream.skipToEnd();
        return "comment";
    }
    if (stream.eatSpace()) return null;

    if (stream.match(/^(?:#|\/\/)/)) {
        stream.skipToEnd();
        return "comment";
    }

    if (header !== null) {
        const label = stream.match(/^"((?:[^"\\]|\\.)*)"?/);
        if (label) {
            state.last = "label";
            state.label = label[1] ?? "";
            return last === "header" && TYPED_BLOCKS.has(header)
                ? "type"
                : "def";
        }
    }
    if (stream.eat('"')) {
        pushContext(state, { role: "quote", marker: null });
        return "string";
    }
    const heredoc = stream.match(/^<<-?([\p{ID_Start}_][\p{ID_Continue}-]*)/u);
    if (heredoc) {
        stream.skipToEnd();
        pushContext(state, { role: "heredoc", marker: heredoc[1] });
        return "string";
    }

    const word = stream.match(IDENTIFIER);
    if (word) return tokenWord(stream, state, word[0]);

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
            pushContext(state, {
                role: header === null ? "object" : "body",
                close: "}",
                block: header ?? context.block,
            });
            if (header === "dynamic") declare(state, state.label);
            state.header = null;
            state.last = ch;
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
            if (!opener.prev || opener.close !== ch) return null;
            state.context = opener.prev;
            state.last = "value";
            if (opener.role !== "interpolation") return null;
            for (const name of opener.pending) declare(state, name);
            return "string-2";
        }

        case ".":
            state.last = last === "typeRoot" ? "typeDot" : ch;
            return null;

        case ",":
            state.last = last === "forName" ? "for" : ch;
            return null;

        case ":":
            state.context = {
                ...context,
                vars: [...context.vars, ...context.pending],
                pending: [],
            };
            state.last = ch;
            return null;

        default:
            return "error";
    }
}

CodeMirror.defineMode("terraform", (config): TerraformMode => ({
    startState: (basecol = 0) => ({
        basecol,
        last: "\n",
        context: {
            role: "body",
            close: null,
            depth: 0,
            block: "",
            marker: null,
            vars: [],
            pending: [],
            prev: null,
        },
        levels: [0],
        header: null,
        label: "",
        attribute: "",
        comment: false,
    }),

    token,

    indent(state, textAfter) {
        if (state.comment || state.context.marker)
            return CodeMirror.Pass as unknown as number;

        // Like terraform fmt, dedent only when the line closes more than it opens
        const line = { ...state };
        const stream = new CodeMirror.StringStream(textAfter);
        while (!stream.eol()) {
            token(stream, line);
            stream.start = stream.pos;
        }
        const { depth } = state.context;
        const levels = nest(
            nest(state.levels, depth),
            Math.min(depth, line.context.depth),
        );
        return state.basecol + (config.indentUnit || 2) * (levels.length - 1);
    },

    electricInput: /^\s*[)\]}]+$/,
    closeBrackets: '()[]{}""',
    lineComment: "#",
    blockCommentStart: "/*",
    blockCommentEnd: "*/",
    fold: "brace",
}));

CodeMirror.registerHelper("hintWords", "terraform", [
    ...new Set([
        ...BLOCKS,
        ...KEYWORDS,
        ...ATOMS,
        ...TYPES,
        ...ROOTS,
        ...FUNCTIONS,
    ]),
]);

CodeMirror.defineMIME("text/x-hcl", "terraform");
CodeMirror.defineMIME("text/x-terraform", "terraform");
