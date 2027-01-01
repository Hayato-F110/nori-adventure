// NORI-98：CI の e2e を飛ばしてよいかの判定（文書だけの PR か）と、分けて流した e2e の結果のまとめの判定
import { describe, expect, it } from "vitest";
import { isDocsOnly, judgeE2e, parseNames } from "../../tools/ci/e2e-gate";

describe("文書だけの変更か（isDocsOnly）", () => {
  it.each([
    [["docs/handoff.md"]],
    [["docs/devlog/2027-01-01.md", "docs/images/plan.png"]],
    [["README.md", "CLAUDE.md", ".claude/skills/retro/SKILL.md"]],
    [["docs/日本語の 名前.md"]],
  ])("文書だけなら飛ばせる：%j", (files) => {
    expect(isDocsOnly(files)).toBe(true);
  });

  it.each([
    ["コードと文書の両方", ["docs/handoff.md", "src/main.ts"]],
    ["コードだけ", ["src/main.ts"]],
    ["CI の設定だけ", [".github/workflows/ci.yml"]],
    ["lockfile だけ", ["package-lock.json"]],
    ["docs に似た名前のフォルダ", ["docs2/a.ts"]],
    ["奥にある docs フォルダのコード", ["src/docs/a.ts"]],
    [".md で終わらない名前", ["src/a.md.ts"]],
    ["変えたファイルが 0 件（読めなかった）", []],
  ])("全部流す：%s", (_name, files) => {
    expect(isDocsOnly(files)).toBe(false);
  });
});

describe("git diff -z の出力を読む（parseNames）", () => {
  it("NUL で区切られた名前に分ける（日本語・空白の名前もそのまま）", () => {
    expect(parseNames("docs/日本語の 名前.md\0src/main.ts\0")).toEqual([
      "docs/日本語の 名前.md",
      "src/main.ts",
    ]);
  });

  it("空の出力は 0 件", () => {
    expect(parseNames("")).toEqual([]);
  });
});

describe("分けて流した e2e のまとめ（judgeE2e）", () => {
  it("check も全部の組も成功なら通す", () => {
    expect(judgeE2e({ check: "success", docsOnly: "false", run: "success" }).ok).toBe(true);
  });

  it("文書だけの PR で、e2e を飛ばしたなら通す", () => {
    expect(judgeE2e({ check: "success", docsOnly: "true", run: "skipped" }).ok).toBe(true);
  });

  // GitHub は、飛ばされた job を必須の検査で「成功」と扱う。ここで落とさないと、流していないのにマージできてしまう
  it.each([
    ["文書だけでないのに飛ばされた", { check: "success", docsOnly: "false", run: "skipped" }],
    ["文書だけかの答えがないのに飛ばされた", { check: "success", docsOnly: "", run: "skipped" }],
    ["組のどれかが落ちた", { check: "success", docsOnly: "false", run: "failure" }],
    ["組のどれかが取り消された・時間切れ", { check: "success", docsOnly: "false", run: "cancelled" }],
    ["文書だけの PR なのに、流れて落ちた", { check: "success", docsOnly: "true", run: "failure" }],
    ["check が落ちた", { check: "failure", docsOnly: "", run: "skipped" }],
    ["check が落ちた（文書だけ）", { check: "failure", docsOnly: "true", run: "skipped" }],
    ["check が取り消された", { check: "cancelled", docsOnly: "true", run: "skipped" }],
    ["結果が読めない", { check: "", docsOnly: "", run: "" }],
  ])("落とす：%s", (_name, results) => {
    expect(judgeE2e(results).ok).toBe(false);
  });
});
