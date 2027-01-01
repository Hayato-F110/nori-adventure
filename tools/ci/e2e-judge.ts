// NORI-98：CI から呼ぶ入口。check と、分けて流した e2e の結果を読み、必須の検査 e2e を緑にしてよいかを決める。
// 使い方（CI の e2e）：CHECK・DOCS_ONLY・RUN を環境変数で渡して node tools/ci/e2e-judge.ts
import { judgeE2e } from "./e2e-gate.ts";

const result = judgeE2e({
  check: process.env["CHECK"] ?? "",
  docsOnly: process.env["DOCS_ONLY"] ?? "",
  run: process.env["RUN"] ?? "",
});
console.info(result.line);
process.exitCode = result.ok ? 0 : 1;
