export function evidenceSections(research) {
  if (research.sections) return research.sections;
  const sections = [];
  if (research.contributions?.length) {
    sections.push({kind:'notes',title:'Team and contributions',items:research.contributions});
  }
  if (research.datasets?.length) {
    const datasets = {kind:'datasets',title:'Dataset sources',items:research.datasets};
    if (research.dataNote) datasets.note = research.dataNote;
    sections.push(datasets);
  } else if (research.dataNote) {
    sections.push({kind:'text',title:'Dataset note',body:research.dataNote});
  }
  if (research.findings?.length) {
    sections.push({kind:'notes',title:'Implementation findings',items:research.findings});
  }
  return sections;
}
