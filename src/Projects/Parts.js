export function getDiagramParts(project) {
  const definitions = project.diagramParts ?? [{id: 'main', title: project.name, start: 0}];
  return definitions.map((definition, index) => ({
    ...definition,
    name: definition.title,
    end: (definitions[index + 1]?.start ?? project.chapters.length) - 1,
    nodes: definition.nodes ?? project.nodes,
    edges: definition.edges ?? project.edges
  }));
}

export function applyLayout(part, layout) {
  if (!layout) return part;
  return {
    ...part,
    nodes: part.nodes.map(node => {
      const point = layout.nodes?.[node.id];
      if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return node;
      return {...node, x: point.x, y: point.y};
    }),
    edges: part.edges.map(edge => {
      const [from, to] = edge;
      const override = layout.edges?.[from + '>' + to];
      return override ? [from, to, override] : edge;
    })
  };
}
