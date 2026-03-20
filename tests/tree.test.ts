import { describe, expect, it } from "vitest";

import { TreeDiagram, TreeTile, treeStyles } from "../src/index.js";

interface TreeNode {
  readonly value: string;
  readonly children: readonly TreeNode[];
}

const tree = (value: string, children: readonly TreeNode[] = []): TreeNode => ({ value, children });

const life = [
  tree("Plantae"),
  tree("Fungi", [tree("Rozellomyceta"), tree("Aphelidiomyceta"), tree("Eumycota")]),
  tree("Protozoa"),
  tree("Bacteria"),
  tree("Animalia", [
    tree("Chordata", [
      tree("Mammalia", [tree("Carnivora", [tree("Feliadae"), tree("Canidae", [tree("Canis")]), tree("Ursidae")])]),
    ]),
  ]),
] as const;

describe("TreeDiagram", () => {
  it("renders the documented Unicode tree example", () => {
    const diagram = TreeDiagram.by<TreeNode>((node) => node.children)(...life);

    expect(Array.from(diagram.renderText((node) => `● ${node.value}`))).toEqual([
      "├─● Plantae",
      "├─● Fungi",
      "│ ├─● Rozellomyceta",
      "│ ├─● Aphelidiomyceta",
      "│ └─● Eumycota",
      "├─● Protozoa",
      "├─● Bacteria",
      "└─● Animalia",
      "  └─● Chordata",
      "    └─● Mammalia",
      "      └─● Carnivora",
      "        ├─● Feliadae",
      "        ├─● Canidae",
      "        │ └─● Canis",
      "        └─● Ursidae",
    ]);
  });

  it("exposes the same tile structure separately from rendering", () => {
    const diagram = TreeDiagram.by<TreeNode>((node) => node.children)(
      tree("root", [tree("left"), tree("right", [tree("leaf")])]),
    );

    expect(Array.from(diagram.tiles())).toEqual([
      [TreeTile.Last],
      [TreeTile.Space, TreeTile.Branch],
      [TreeTile.Space, TreeTile.Last],
      [TreeTile.Space, TreeTile.Space, TreeTile.Last],
    ]);
    expect(Array.from(diagram.nodes()).map((node) => node.value)).toEqual([
      "root",
      "left",
      "right",
      "leaf",
    ]);
  });

  it("stays lazy while iterating a tree", () => {
    let childLookups = 0;
    const root = tree("root", [tree("child", [tree("grandchild")])]);
    const diagram = TreeDiagram.by<TreeNode>((node) => {
      childLookups += 1;
      return node.children;
    })(root);

    const iterator = diagram.renderText((node) => node.value);

    expect(childLookups).toBe(0);
    expect(iterator.next().value).toBe("└─root");
    expect(childLookups).toBe(0);
    expect(iterator.next().value).toBe("  └─child");
    expect(childLookups).toBe(1);
  });

  it("supports alternate textual styles", () => {
    const diagram = TreeDiagram.by<TreeNode>((node) => node.children)(
      tree("root", [tree("left"), tree("right")]),
    );

    expect(Array.from(diagram.renderText((node) => node.value, treeStyles.ascii))).toEqual([
      "+-root",
      "  |-left",
      "  +-right",
    ]);
  });
});
