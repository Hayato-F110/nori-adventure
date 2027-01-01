// NORI-98：CI から呼ぶ入口。文書だけの PR なら docs-only=true、それ以外と、分からないときは docs-only=false を出す。
// 使い方（CI の check。checkout は fetch-depth: 2）：node tools/ci/e2e-scope.ts >> "$GITHUB_OUTPUT"
import { execFileSync } from "node:child_process";
import { isDocsOnly, parseNames } from "./e2e-gate.ts";

const git = (...args: string[]): string => execFileSync("git", args, { encoding: "utf8" });

const docsOnly = (): boolean => {
  // main への push では、いつも全部流す
  if (process.env["GITHUB_EVENT_NAME"] !== "pull_request") return false;
  try {
    // PR の checkout は「main に PR を合わせたコミット」。親が 2 つなければ前提が違うので、ここで例外になり全部流す
    git("rev-parse", "--verify", "--quiet", "HEAD^2");
    // 1 つ目の親（main）との差が PR の変更。--no-renames：src/ から docs/ への移動を、消したファイルとしても出す
    const files = parseNames(git("diff", "--name-only", "--no-renames", "-z", "HEAD^1", "HEAD"));
    for (const file of files) console.error(file); // 判定に使った名前をログに残す（標準出力は GITHUB_OUTPUT に入る）
    return isDocsOnly(files);
  } catch (err) {
    console.error("変えたファイルを読めないので、e2e を全部流す：", err);
    return false;
  }
};

console.info(`docs-only=${String(docsOnly())}`);
