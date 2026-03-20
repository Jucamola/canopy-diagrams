export enum TreeTile {
  Space = "Space",
  Last = "Last",
  Branch = "Branch",
  Extender = "Extender",
}

export interface Expandable<NodeType> {
  children(node: NodeType): readonly NodeType[];
}

export type TreeChildren<NodeType> = (node: NodeType) => readonly NodeType[];

export interface TreeStyle<LineType> {
  serialize(tiles: readonly TreeTile[], node: LineType): LineType;
}

export class TextualTreeStyle implements TreeStyle<string> {
  public constructor(
    public readonly space: string,
    public readonly last: string,
    public readonly branch: string,
    public readonly extender: string,
  ) {}

  public serialize(tiles: readonly TreeTile[], node: string): string {
    return tiles.map((tile) => this.text(tile)).join("") + node;
  }

  public text(tile: TreeTile): string {
    switch (tile) {
      case TreeTile.Space:
        return this.space;
      case TreeTile.Last:
        return this.last;
      case TreeTile.Branch:
        return this.branch;
      case TreeTile.Extender:
        return this.extender;
    }
  }

  public followOnText(tile: TreeTile): string {
    switch (tile) {
      case TreeTile.Space:
        return this.space;
      case TreeTile.Last:
        return this.space;
      case TreeTile.Branch:
        return this.extender;
      case TreeTile.Extender:
        return this.extender;
    }
  }
}

export const treeStyles = {
  default: new TextualTreeStyle("  ", "└─", "├─", "│ "),
  rounded: new TextualTreeStyle("  ", "╰─", "├─", "│ "),
  ascii: new TextualTreeStyle("  ", "+-", "|-", "| "),
} as const;

export type TreeEntry<NodeType> = readonly [tiles: readonly TreeTile[], node: NodeType];

export class TreeDiagram<NodeType> {
  private readonly roots: readonly NodeType[];
  private readonly getChildren: TreeChildren<NodeType>;

  private constructor(roots: readonly NodeType[], getChildren: TreeChildren<NodeType>) {
    this.roots = [...roots];
    this.getChildren = getChildren;
  }

  public static by<NodeType>(getChildren: TreeChildren<NodeType>) {
    return (...roots: NodeType[]): TreeDiagram<NodeType> => new TreeDiagram(roots, getChildren);
  }

  public static fromExpandable<NodeType>(
    expandable: Expandable<NodeType>,
    ...roots: NodeType[]
  ): TreeDiagram<NodeType> {
    return new TreeDiagram(roots, (node) => expandable.children(node));
  }

  public *entries(): Generator<TreeEntry<NodeType>, void, undefined> {
    yield* this.walk([], this.roots);
  }

  public *map<RowType>(
    line: (node: NodeType, tiles: readonly TreeTile[]) => RowType,
  ): Generator<RowType, void, undefined> {
    for (const [tiles, node] of this.entries()) {
      yield line(node, tiles);
    }
  }

  public *render<LineType>(
    line: (node: NodeType) => LineType,
    style: TreeStyle<LineType>,
  ): Generator<LineType, void, undefined> {
    for (const [tiles, node] of this.entries()) {
      yield style.serialize(tiles, line(node));
    }
  }

  public renderText(
    line: (node: NodeType) => string,
    style: TreeStyle<string> = treeStyles.default,
  ): Generator<string, void, undefined> {
    return this.render(line, style);
  }

  public *nodes(): Generator<NodeType, void, undefined> {
    for (const [, node] of this.entries()) {
      yield node;
    }
  }

  public *tiles(): Generator<readonly TreeTile[], void, undefined> {
    for (const [tiles] of this.entries()) {
      yield tiles;
    }
  }

  private *walk(
    level: readonly TreeTile[],
    input: readonly NodeType[],
  ): Generator<TreeEntry<NodeType>, void, undefined> {
    const lastIndex = input.length - 1;

    for (const [index, item] of input.entries()) {
      const connector = index === lastIndex ? TreeTile.Last : TreeTile.Branch;
      const continuation = index === lastIndex ? TreeTile.Space : TreeTile.Extender;
      const tiles = [...level, connector] as const;

      yield [tiles, item];
      yield* this.walk([...level, continuation], this.getChildren(item));
    }
  }
}
