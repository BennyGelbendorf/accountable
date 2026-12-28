// Claude Code runs this before each command of the reviewer subagent (see .claude/agents/reviewer.md).
// Its tool list can't limit Bash to some commands, so this lets through only commands that read.
import { json } from "node:stream/consumers";

const BLOCK = 2; // the exit code that stops the tool and sends stderr to Claude

const isFlag = (arg) => arg.startsWith("-");
const anything = () => true;

/** Each command that may run, and whether these arguments only read. */
const COMMANDS = {
  ...Object.fromEntries(
    [
      "basename",
      "cat",
      "cd",
      "cut",
      "diff",
      "dirname",
      "echo",
      "grep",
      "head",
      "ls",
      "nl",
      "pwd",
      "tail",
      "tr",
      "true",
      "wc",
    ].map((name) => [name, anything]),
  ),
  git: gitReads,
  sed: ([quiet, script = "", ...files]) =>
    quiet === "-n" && /^[\d,$]+p(;[\d,$]+p)*$/.test(script) && !files.some(isFlag),
  sort: (args) => args.filter(isFlag).every((flag) => /^-[bdfghknruVs\d.,]+$/.test(flag)), // -o writes a file
  uniq: (args) => args.every((arg) => /^-[cdiu]+$/.test(arg)), // a second file name is written to
};

const GIT_LISTS = /^(--(show-current|list|all|remotes|merged|no-merged|contains)|-[alrv]+)$/;
const GIT = {
  ...Object.fromEntries(
    ["blame", "cat-file", "describe", "diff", "diff-tree", "log", "ls-files", "ls-tree", "merge-base"]
      .concat(["rev-list", "rev-parse", "shortlog", "show", "status"])
      .map((name) => [name, anything]),
  ),
  // -O opens the files in another program
  grep: (args) => !args.some((arg) => /^(-[a-zA-Z]*O|--op)/.test(arg)),
  // A name on its own creates a branch
  branch: (args) =>
    args.filter(isFlag).every((flag) => GIT_LISTS.test(flag)) &&
    (args.every(isFlag) || args.some((arg) => /^(-l|--(list|merged|no-merged|contains))$/.test(arg))),
  remote: (args) => args.every((arg) => arg === "-v"),
};

/** Git accepts shortened options, so --outp=file writes a file too. */
function writesOutput(arg) {
  const [name] = arg.split("=");
  return name.length > 2 && "--output".startsWith(name);
}

function gitReads(args) {
  let rest = args;
  while (rest[0] === "--no-pager" || rest[0] === "-C") rest = rest.slice(rest[0] === "-C" ? 2 : 1);
  const [name, ...others] = rest;
  return Object.hasOwn(GIT, name) && !others.some(writesOutput) && GIT[name](others);
}

// One piece of a command at a time, as Bash reads it. What none of these match is refused: other
// redirects, $ and backquotes, which can run a command, brackets, and & on its own.
const PIECES = [
  ["skip", /\\\n|[12&]?>[ \t]*\/dev\/null(?![^\s;|&])|2>&1(?![^\s;|&])/y],
  ["space", /[ \t]+/y],
  ["next", /&&|\|\||[|;\n]/y],
  ["text", /'([^']*)'/y],
  ["quoted", /"((?:[^"\\$`]|\\[^]|\$(?=["\s|)/\\]))*)"/y],
  ["text", /\\([^\n])/y],
  ["text", /(@\{[\w./-]*\}|[^\s'"\\$`<>|;&(){}])/y],
];

function pieceAt(command, at) {
  for (const [kind, pattern] of PIECES) {
    pattern.lastIndex = at;
    const match = pattern.exec(command);
    if (match) return { kind, length: match[0].length, text: match[1] };
  }
  throw new Error(`it can't check this part: ${command.slice(at, at + 30)}`);
}

/** The commands in a line, each as a list of words without their quotes. */
function parse(command) {
  const commands = [[]];
  let isInWord = false;
  for (let at = 0; at < command.length;) {
    const { kind, length, text } = pieceAt(command, at);
    at += length;
    if (kind === "text" || kind === "quoted") {
      const words = commands.at(-1);
      if (!isInWord) words.push("");
      words[words.length - 1] += kind === "quoted" ? text.replace(/\\(["\\$`])/g, "$1") : text;
      isInWord = true;
    } else if (kind !== "skip") {
      isInWord = false;
      if (kind === "next") commands.push([]);
    }
  }
  return commands.filter((words) => words.length);
}

try {
  const { tool_input: input } = await json(process.stdin);
  for (const [name, ...args] of parse(input.command))
    if (!Object.hasOwn(COMMANDS, name) || !COMMANDS[name](args))
      throw new Error(`not allowed: ${[name, ...args].join(" ")}`);
} catch (error) {
  // Any other exit code would let the command run, so a mistake in here blocks too.
  console.error(
    `Blocked, because the reviewer only runs commands that read: ${error.message}\n` +
      "Use git diff, log, show, grep, blame or status, or cat, head, tail, grep, sed -n 1,20p, ls, wc, sort or uniq, " +
      "joined with | or && if needed. The Read, Grep and Glob tools work too.",
  );
  process.exitCode = BLOCK;
}
