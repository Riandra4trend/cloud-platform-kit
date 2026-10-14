import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const RULE = {
	DASH: "no-dash",
	LIST_FULL_STOP: "list-item-full-stop",
	AGENT_STUB: "claude-md-stub",
};

const DASH_CODE_POINTS = [0x2012, 0x2013, 0x2014, 0x2015, 0x2e3a, 0x2e3b, 0xfe31, 0xfe32, 0xfe58, 0xff0d];
const DASH_GLYPHS = new RegExp(`[${String.fromCodePoint(...DASH_CODE_POINTS)}]`, "u");
const BINARY_EXTENSIONS = new Set([
	".png",
	".jpg",
	".jpeg",
	".gif",
	".webp",
	".ico",
	".pdf",
	".woff",
	".woff2",
]);
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+\S/;
const FENCE = /^\s*(?:```|~~~)/;
const CONTINUATION = /^\s+\S/;
const LINE_BREAK = /\r?\n/;
const CLAUDE_STUB = "@AGENTS.md";

const repositoryFiles = () =>
	execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], {
		cwd: ROOT,
		encoding: "utf8",
	})
		.split("\0")
		.filter((path) => path !== "");

const isText = (path, buffer) => !BINARY_EXTENSIONS.has(extname(path).toLowerCase()) && !buffer.includes(0);

const dashViolations = (path, text) =>
	text.split(LINE_BREAK).flatMap((line, index) =>
		DASH_GLYPHS.test(line)
			? [
					{
						path,
						line: index + 1,
						rule: RULE.DASH,
						detail: "rewrite with a comma, colon, semicolon or full stop",
					},
				]
			: [],
	);

const flush = (state) =>
	state.open === null ? state : { ...state, endings: [...state.endings, state.open], open: null };

const nextState = (state, line, index) => {
	if (FENCE.test(line)) {
		return { ...flush(state), fenced: !state.fenced };
	}
	if (state.fenced) {
		return state;
	}
	if (LIST_ITEM.test(line)) {
		return { ...flush(state), open: { line: index + 1, text: line } };
	}
	if (state.open !== null && CONTINUATION.test(line)) {
		return { ...state, open: { line: index + 1, text: line } };
	}
	return flush(state);
};

const listItemEndings = (text) =>
	flush(text.split(LINE_BREAK).reduce(nextState, { endings: [], open: null, fenced: false })).endings;

const listViolations = (path, text) =>
	extname(path).toLowerCase() !== ".md"
		? []
		: listItemEndings(text)
				.filter((ending) => /[^.]\.$/.test(ending.text.trimEnd()))
				.map((ending) => ({
					path,
					line: ending.line,
					rule: RULE.LIST_FULL_STOP,
					detail: "a list item carries no closing full stop",
				}));

const stubViolations = (files) => {
	if (!files.includes("CLAUDE.md")) {
		return [{ path: "CLAUDE.md", line: 1, rule: RULE.AGENT_STUB, detail: "CLAUDE.md is missing" }];
	}
	const content = readFileSync(join(ROOT, "CLAUDE.md"), "utf8").replace(/\r?\n$/, "");
	return content === CLAUDE_STUB
		? []
		: [{ path: "CLAUDE.md", line: 1, rule: RULE.AGENT_STUB, detail: `must contain exactly ${CLAUDE_STUB}` }];
};

const files = repositoryFiles();
const violations = [
	...stubViolations(files),
	...files.flatMap((path) => {
		const buffer = readFileSync(join(ROOT, path));
		const text = buffer.toString("utf8");
		return isText(path, buffer) ? [...dashViolations(path, text), ...listViolations(path, text)] : [];
	}),
];

if (violations.length > 0) {
	for (const violation of violations) {
		console.error(`${violation.path}:${violation.line} ${violation.rule} ${violation.detail}`);
	}
	console.error(`repository rules: ${violations.length} violation(s)`);
	process.exit(1);
}
console.log(`repository rules: ${files.length} files checked, no violations`);
