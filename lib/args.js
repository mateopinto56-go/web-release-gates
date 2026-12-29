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

// Run a tool and exit with its code. A path that cannot be read or written is exit 2: Node's own code for an uncaught
// error is 1, which here means "problems found".
export async function main(run) {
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
    code = await run(process.argv);
  } catch (e) {
    if (!e?.syscall) throw e;
    console.error(e.message);
    code = 2;
  }
  // Not process.exit(): it cuts a long output that is still on its way to another program.
  process.exitCode = unwritable ? 2 : code;
}
