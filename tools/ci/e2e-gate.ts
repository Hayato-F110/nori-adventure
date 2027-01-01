// NORI-98：CI の e2e を、①文書だけの PR では飛ばす ②分けて流した結果を 1 つにまとめる、の判定。
// 入口は tools/ci/e2e-scope.ts（①）と tools/ci/e2e-judge.ts（②）。テストは tests/tools/e2eGate.test.ts

/** git diff --name-only -z の出力（NUL 区切り）を、名前の並びにする */
export const parseNames = (raw: string): string[] => raw.split("\0").filter((name) => name !== "");

/** 変えたファイルがすべて docs/ の下か *.md か。0 件（読めなかった）は「文書だけ」と言わず、全部流す側に倒す */
export const isDocsOnly = (files: string[]): boolean =>
  files.length > 0 && files.every((file) => file.startsWith("docs/") || file.endsWith(".md"));

export type E2eResults = {
  /** check の job の結果（success・failure・cancelled・skipped） */
  check: string;
  /** e2e-scope.ts の答え（"true"・"false"。答えがなければ空） */
  docsOnly: string;
  /** e2e-run の全部の組をまとめた結果 */
  run: string;
};

/**
 * 必須の検査 e2e を緑にしてよいか。GitHub は飛ばされた job を必須の検査で「成功」と扱うので、
 * 飛ばされてよいのは「check が成功」で「文書だけ」のときだけ、とここで確かめる。知らない値はすべて落とす
 */
export const judgeE2e = (r: E2eResults): { ok: boolean; line: string } => {
  const expected = r.docsOnly === "true" ? "skipped" : "success";
  const ok = r.check === "success" && r.run === expected;
  const detail = `check=${r.check}・文書だけ=${r.docsOnly}・e2e の組=${r.run}（期待：${expected}）`;
  return { ok, line: `${ok ? "OK" : "NG"}：${detail}` };
};
