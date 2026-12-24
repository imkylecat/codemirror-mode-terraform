import "codemirror";

declare module "codemirror" {
    interface ModeSpecOptions {
        /** Read the document as a template file, optionally of another mode. */
        template?: boolean | string | undefined;
    }

    interface ShowHintOptions {
        /** Text of other files to complete names from. */
        sources?: readonly string[] | undefined;
    }
}
