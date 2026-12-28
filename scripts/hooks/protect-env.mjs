// Claude Code runs this before it edits a file or runs a command (see .claude/settings.json).
// It blocks changes to .env, which holds the owner's secrets. .env.example can still be edited.
import { basename } from "node:path";
import { json } from "node:stream/consumers";

const BLOCK = 2; // the exit code that stops the tool and sends stderr to Claude

// .env as a whole file name, in any folder, quoted or not.
const ENV_FILE = String.raw`(?:[^\s"'<>|;&]*[\\/])?\.env(?![\w.-])`;
const REDIRECT = new RegExp(String.raw`>\s*["']?${ENV_FILE}`, "i");
const MENTION = new RegExp(String.raw`(?:^|[\s"'=:])${ENV_FILE}`, "i");
const WRITING_COMMAND =
  /^\s*(?:sudo\s+)?(?:tee|cp|mv|rm|dd|ln|touch|truncate|install|sed\s.*-i|perl\s.*-\w*i|(?:set|add|clear)-content|out-file|(?:new|copy|move|remove|rename)-item|copy|move|del|ren|ni|sc|ac)\b/i;

/** Commands can hide a change in ways this can't see, such as inside a script. It catches the plain ones. */
function commandChangesEnv(command) {
  return (
    REDIRECT.test(command) ||
    command.split(/[;&|\n({]/).some((part) => WRITING_COMMAND.test(part) && MENTION.test(part))
  );
}

const { tool_input: input } = await json(process.stdin);
const path = input.file_path ?? input.notebook_path ?? "";
// Windows ignores the case of file names, so .ENV is the same file.
const editsEnv = basename(path.replaceAll("\\", "/")).toLowerCase() === ".env";
if (editsEnv || commandChangesEnv(input.command ?? "")) {
  console.error("Blocked: .env holds the owner's secrets, so don't change it. Ask them to make the change themselves.");
  process.exitCode = BLOCK;
}
