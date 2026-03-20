export enum DagTile {
  Space = "Space",
  Corner = "Corner",
  Vertical = "Vertical",
  FirstMid = "FirstMid",
  Horizontal = "Horizontal",
  MidLast = "MidLast",
  Cross = "Cross",
  Overlap = "Overlap",
}

export interface DagStyle<LineType> {
  serialize(tiles: readonly DagTile[], node: LineType): LineType;
}

export class TextualDagStyle implements DagStyle<string> {
  public constructor(
    public readonly space: string,
    public readonly corner: string,
    public readonly vertical: string,
    public readonly firstMid: string,
    public readonly horizontal: string,
    public readonly midLast: string,
    public readonly cross: string,
    public readonly overlap: string,
  ) {}

  public serialize(tiles: readonly DagTile[], node: string): string {
    return tiles.map((tile) => this.text(tile)).join("") + node;
  }

  public text(tile: DagTile): string {
    switch (tile) {
      case DagTile.Space:
        return this.space;
      case DagTile.Corner:
        return this.corner;
      case DagTile.Vertical:
        return this.vertical;
      case DagTile.FirstMid:
        return this.firstMid;
      case DagTile.Horizontal:
        return this.horizontal;
      case DagTile.MidLast:
        return this.midLast;
      case DagTile.Cross:
        return this.cross;
      case DagTile.Overlap:
        return this.overlap;
    }
  }

  public followOnText(tile: DagTile): string {
    switch (tile) {
      case DagTile.Space:
      case DagTile.Horizontal:
      case DagTile.Corner:
      case DagTile.MidLast:
      case DagTile.Overlap:
        return this.space;
      case DagTile.Vertical:
      case DagTile.FirstMid:
      case DagTile.Cross:
        return this.vertical;
    }
  }
}

export const dagStyles = {
  default: new TextualDagStyle("  ", "└─", "│ ", "├─", "──", "┴─", "│─", "┼─"),
  ascii: new TextualDagStyle("  ", "+-", "| ", "+-", "--", "+-", "|-", "+-"),
} as const;

export type DagEntry<NodeType> = readonly [node: NodeType, parents: readonly NodeType[]];
export type DagEdge<NodeType> = readonly [source: NodeType, destination: NodeType];

const TILE_BY_ORDINAL = [
  DagTile.Space,
  DagTile.Corner,
  DagTile.Vertical,
  DagTile.FirstMid,
  DagTile.Horizontal,
  DagTile.MidLast,
  DagTile.Cross,
  DagTile.Overlap,
] as const;

function getRequired<K, V>(map: Map<K, V>, key: K, message: string): V {
  const value = map.get(key);

  if (value === undefined) {
    throw new Error(message);
  }

  return value;
}

function tileFromOrdinal(ordinal: number): DagTile {
  const tile = TILE_BY_ORDINAL[ordinal];

  if (tile === undefined) {
    throw new Error(`Unsupported DAG tile ordinal: ${ordinal}`);
  }

  return tile;
}

export class Dag<NodeType> {
  private readonly sortedNodesInternal: readonly NodeType[];
  private readonly parentsByNode: ReadonlyMap<NodeType, readonly NodeType[]>;
  private readonly childrenByNode: ReadonlyMap<NodeType, readonly NodeType[]>;
  private readonly edgesInternal: readonly DagEdge<NodeType>[];

  private constructor(
    sortedNodes: readonly NodeType[],
    parentsByNode: ReadonlyMap<NodeType, readonly NodeType[]>,
    childrenByNode: ReadonlyMap<NodeType, readonly NodeType[]>,
    edges: readonly DagEdge<NodeType>[],
  ) {
    this.sortedNodesInternal = [...sortedNodes];
    this.parentsByNode = parentsByNode;
    this.childrenByNode = childrenByNode;
    this.edgesInternal = [...edges];
  }

  public static fromEntries<NodeType>(entries: Iterable<DagEntry<NodeType>>): Dag<NodeType> {
    const normalized = Array.from(entries, ([node, parents]) => [node, [...parents]] as const);
    const indexes = new Map<NodeType, number>();

    normalized.forEach(([node], index) => {
      if (indexes.has(node)) {
        throw new Error("A DAG cannot contain duplicate node declarations.");
      }

      indexes.set(node, index);
    });

    const parentsByNode = new Map<NodeType, readonly NodeType[]>();
    const childrenByNode = new Map<NodeType, NodeType[]>();
    const indegree = new Map<NodeType, number>();

    for (const [node] of normalized) {
      childrenByNode.set(node, []);
    }

    for (const [node, parents] of normalized) {
      parentsByNode.set(node, parents);
      indegree.set(node, parents.length);

      for (const parent of parents) {
        if (!indexes.has(parent)) {
          throw new Error("Every parent referenced by a DAG entry must also be declared as a node.");
        }

        getRequired(
          childrenByNode,
          parent,
          "Internal DAG error: parent node is missing from the child index.",
        ).push(node);
      }
    }

    const ready = normalized
      .filter(([node]) => indegree.get(node) === 0)
      .map(([node]) => node);
    const sortedNodes: NodeType[] = [];

    while (ready.length > 0) {
      ready.sort((left, right) => {
        const leftIndex = getRequired(indexes, left, "Internal DAG error: left node has no index.");
        const rightIndex = getRequired(indexes, right, "Internal DAG error: right node has no index.");

        return leftIndex - rightIndex;
      });

      const node = ready.shift();

      if (node === undefined) {
        break;
      }

      sortedNodes.push(node);

      for (const child of getRequired(
        childrenByNode,
        node,
        "Internal DAG error: node is missing from the child index.",
      )) {
        const nextDegree =
          getRequired(indegree, child, "Internal DAG error: child node has no indegree.") - 1;

        indegree.set(child, nextDegree);

        if (nextDegree === 0) {
          ready.push(child);
        }
      }
    }

    if (sortedNodes.length !== normalized.length) {
      throw new Error("The provided graph contains a cycle.");
    }

    const frozenChildren = new Map<NodeType, readonly NodeType[]>(
      Array.from(childrenByNode, ([node, children]) => [node, [...children]]),
    );
    const edges = normalized.flatMap(([node, parents]) =>
      parents.map((parent) => [node, parent] as const),
    );

    return new Dag(sortedNodes, parentsByNode, frozenChildren, edges);
  }

  public get sorted(): readonly NodeType[] {
    return this.sortedNodesInternal;
  }

  public parentsOf(node: NodeType): readonly NodeType[] {
    return this.parentsByNode.get(node) ?? [];
  }

  public childrenOf(node: NodeType): readonly NodeType[] {
    return this.childrenByNode.get(node) ?? [];
  }

  public edges(): readonly DagEdge<NodeType>[] {
    return this.edgesInternal;
  }
}

export type DagDiagramLine<NodeType> = readonly [tiles: readonly DagTile[], node: NodeType];

export class DagDiagram<NodeType> {
  private readonly lines: readonly DagDiagramLine<NodeType>[];

  public constructor(dag: Dag<NodeType>) {
    const nodes = [...dag.sorted];
    const indexes = new Map(nodes.map((node, index) => [node, index] as const));
    const layout = nodes.map((_, index) => Array.from({ length: index }, () => 0));

    for (const [source, destination] of dag.edges()) {
      const sourceIndex = indexes.get(source);
      const destinationIndex = indexes.get(destination);

      if (sourceIndex === undefined || destinationIndex === undefined) {
        throw new Error("Every DAG edge must reference nodes that exist in the sorted node list.");
      }

      if (destinationIndex >= sourceIndex) {
        throw new Error("DAG edges must point to an earlier node in topological order.");
      }

      const sourceRow = layout[sourceIndex];

      if (sourceRow === undefined) {
        throw new Error("Internal DAG error: source row is missing from the layout.");
      }

      sourceRow[destinationIndex] = (sourceRow[destinationIndex] ?? 0) | 1;

      for (let index = destinationIndex + 1; index < sourceIndex; index += 1) {
        const intermediateRow = layout[index];

        if (intermediateRow === undefined) {
          throw new Error("Internal DAG error: intermediate row is missing from the layout.");
        }

        intermediateRow[destinationIndex] = (intermediateRow[destinationIndex] ?? 0) | 2;
        sourceRow[index] = (sourceRow[index] ?? 0) | 4;
      }
    }

    this.lines = layout.map((row, index) => {
      const node = nodes[index];

      if (node === undefined) {
        throw new Error("Internal DAG error: layout row is missing its corresponding node.");
      }

      return [row.map((ordinal) => tileFromOrdinal(ordinal)), node] as const;
    });
  }

  public get size(): number {
    return this.lines.length;
  }

  public render<LineType>(line: (node: NodeType) => LineType, style: DagStyle<LineType>): LineType[] {
    return this.lines.map(([tiles, node]) => style.serialize(tiles, line(node)));
  }

  public renderText(
    line: (node: NodeType) => string,
    style: DagStyle<string> = dagStyles.default,
  ): string[] {
    return this.render(line, style);
  }

  public nodes(): NodeType[] {
    return this.lines.map(([, node]) => node);
  }

  public tiles(): DagTile[][] {
    return this.lines.map(([tiles]) => [...tiles]);
  }
}
