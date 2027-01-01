// NORI-98：CI の e2e の分け方に、流し忘れ・見逃しの穴がないかを、設定のファイルから確かめる
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import config from "../../playwright.config";

const ci = readFileSync(path.resolve(import.meta.dirname, "../../.github/workflows/ci.yml"), "utf8").replace(
  /\r\n/g,
  "\n",
);
/** job の名前から、次の job の前までの文 */
const job = (name: string): string =>
  new RegExp(`^ {2}${name}:\\n((?: {4}.*\\n|\\n| {2}#.*\\n)*)`, "m").exec(`${ci}\n`)?.[1] ?? "";
const args = [...job("e2e-run").matchAll(/^\s+args:\s*"([^"\n]*)"/gm)].map((m) => m[1] ?? "");

describe("e2e の分け方（e2e-run）", () => {
  it("Playwright の組（project）を全部、どれかの機械で流す", () => {
    const used = new Set(args.map((a) => /--project=(\S+)/.exec(a)?.[1]));
    expect(used).toEqual(new Set((config.projects ?? []).map((p) => p.name)));
  });

  it("分割（--shard）は 1/n〜n/n が 1 つずつそろっている", () => {
    const shards = args.flatMap((a) => /--shard=(\d+\/\d+)/.exec(a)?.[1] ?? []);
    expect(shards.length).toBeGreaterThan(1);
    expect(shards).toEqual(shards.map((_, i) => `${i + 1}/${shards.length}`));
  });

  it("前提の組を持つ組は --no-deps で流す（付けないと、前提のテストが重ねて流れて時間が減らない）", () => {
    for (const p of config.projects ?? []) {
      if ((p.dependencies ?? []).length === 0) continue;
      for (const a of args.filter((x) => x.includes(`--project=${p.name}`))) expect(a).toContain("--no-deps");
    }
  });

  it("1 つの組が落ちても、ほかの組を止めない（全部の結果を読めるように）", () => {
    expect(job("e2e-run")).toMatch(/^\s+fail-fast:\s*false\b/m);
  });

  it("成果物の名前が組ごとに違う（同じ名前だと片方しか残らない）", () => {
    const names = [...job("e2e-run").matchAll(/^\s+name:\s*((?:playwright-report|e2e-results)\S*.*)$/gm)];
    expect(names).toHaveLength(2);
    for (const [, name] of names) expect(name).toContain("${{ matrix.name }}");
  });

  it("飛ばすのは、文書だけと分かったとき（'true'）だけ", () => {
    expect(job("e2e-run")).toMatch(/^ {4}if:\s*needs\.check\.outputs\.docs-only != 'true'$/m);
  });
});

describe("まとめ役（e2e。main を守る設定の必須の検査の名前）", () => {
  it("前の job が落ちても飛ばされても、必ず動く（飛ばされた job は成功と扱われるため）", () => {
    expect(job("e2e")).toMatch(/^ {4}if:\s*always\(\)/m);
    expect(job("e2e")).toMatch(/^ {4}needs:\s*\[check, e2e-run\]/m);
  });

  it("check・文書だけか・全部の組の結果を渡して判定する", () => {
    for (const ref of ["needs.check.result", "needs.check.outputs.docs-only", "needs.e2e-run.result"]) {
      expect(job("e2e")).toContain(`\${{ ${ref} }}`);
    }
    expect(job("e2e")).toMatch(/run:\s*node tools\/ci\/e2e-judge\.ts/);
  });
});
