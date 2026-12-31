// Arguments and exit codes shared by the tools.
import { parseArgs } from "node:util";

// Options are { name: { type: "string" | "boolean" } }. Returns { values, operands }, or null after printing the problem
// and the usage: an option that does not exist, a missing value or an extra argument must not be ignored.
export function readArgs(argv, options, maxOperands, usage) {
  try {
    const all = Object.fromEntries(Object.entries(options).map(([k, o]) => [k, { ...o, multiple: true }]));
    const { values, positionals } = parseArgs({ args: argv.slice(2), options: all, allowPositionals: true });
    if (positionals.length > maxOperands) throw new Error(`unexpected argument ${JSON.stringify(positionals[maxOperands])}`);
    // a repeated option keeps its first value
    return { values: Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v[0]])), operands: positionals };
  } catch (e) {
    console.error(e.message + "\n" + usage);
    return null;
  }
}

// --site [--max N], for a site that is already published. Returns the most pages to read, or null after printing the problem and the usage.
export const SITE = { site: { type: "boolean" }, max: { type: "string" } };
export function sitePages({ site, max }, isAddress, usage) {
  const wrong = site && !isAddress ? "--site is for a web address: a folder is always checked whole"
    : max !== undefined && (!site || !/^[1-9]\d{0,5}$/.test(max)) ? "--max is the most pages that --site reads, a number from 1" : null;
  if (wrong) console.error(`${wrong}\n${usage}`);
  return wrong ? null : Number(max ?? 200);
}

const HELP = "\nExit codes: 0 passed, 1 problems found, 2 usage error, or a file or address that cannot be read, or a file that cannot be written.\nhttps://github.com/mateopinto56-go/web-release-gates#readme";

// Run a tool and exit with its code; --help alone prints how to use it. A path that cannot be read or written is exit 2: Node's own code for an uncaught
// error is 1, which here means "problems found".
export async function main(run, usage) {
  // Before the tool writes: Node 26.14 drops the error of a console.log that nobody is listening for yet.
  let unwritable = false;
  process.stdout.on("error", (e) => {
    if (e.code === "EPIPE" || unwritable) return; // EPIPE: the other program stopped reading, as `head` does
    console.error(e.message);
    unwritable = true;
    process.exitCode = 2;
  });
  let code;
  try {
    const [, , first, ...more] = process.argv;
    const help = ["--help", "-h"].includes(first) && !more.length;
    if (help) console.log(usage + HELP);
    code = help ? 0 : await run(process.argv);
  } catch (e) {
    if (!e?.syscall) throw e;
    console.error(e.message);
    code = 2;
  }
  // Not process.exit(): it cuts a long output that is still on its way to another program.
  process.exitCode = unwritable ? 2 : code;
}
