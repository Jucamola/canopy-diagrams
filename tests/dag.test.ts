import { describe, expect, it } from "vitest";

import { Dag, DagDiagram, DagTile, dagStyles } from "../src/index.js";

describe("DagDiagram", () => {
  it("renders the documented DAG example when given the matching topological order", () => {
    const dag = Dag.fromEntries<string>([
      ["Any", []],
      ["Matchable", ["Any"]],
      ["AnyRef", ["Matchable"]],
      ["List[Int]", ["AnyRef"]],
      ["AnyVal", ["Matchable"]],
      ["Boolean", ["AnyVal"]],
      ["Int", ["AnyVal"]],
      ["Unit", ["AnyVal"]],
      ["String", ["AnyRef"]],
      ["Null", ["String", "List[Int]"]],
      ["Nothing", ["Null", "Unit", "Boolean", "Int"]],
    ]);

    const diagram = new DagDiagram(dag);

    expect(diagram.renderText((node) => `▪ ${node}`)).toEqual([
      "▪ Any",
      "└─▪ Matchable",
      "  ├─▪ AnyRef",
      "  │ ├─▪ List[Int]",
      "  └─│─│─▪ AnyVal",
      "    │ │ ├─▪ Boolean",
      "    │ │ ├─│─▪ Int",
      "    │ │ └─│─│─▪ Unit",
      "    └─│───│─│─│─▪ String",
      "      └───│─│─│─┴─▪ Null",
      "          └─┴─┴───┴─▪ Nothing",
    ]);
  });

  it("exposes node and tile rows for post-processing", () => {
    const dag = Dag.fromEntries<string>([
      ["Root", []],
      ["Left", ["Root"]],
      ["Right", ["Root"]],
      ["Leaf", ["Left", "Right"]],
    ]);

    const diagram = new DagDiagram(dag);

    expect(diagram.nodes()).toEqual(["Root", "Left", "Right", "Leaf"]);
    expect(diagram.tiles()).toEqual([
      [],
      [DagTile.FirstMid],
      [DagTile.Corner, DagTile.Cross],
      [DagTile.Space, DagTile.Corner, DagTile.MidLast],
    ]);
    expect(diagram.size).toBe(4);
  });

  it("supports alternate DAG styles", () => {
    const dag = Dag.fromEntries<string>([
      ["Root", []],
      ["Child", ["Root"]],
    ]);

    const diagram = new DagDiagram(dag);

    expect(diagram.renderText((node) => node, dagStyles.ascii)).toEqual(["Root", "+-Child"]);
  });

  it("rejects cyclic graphs", () => {
    expect(() =>
      Dag.fromEntries<string>([
        ["A", ["B"]],
        ["B", ["A"]],
      ]),
    ).toThrow("cycle");
  });
});
