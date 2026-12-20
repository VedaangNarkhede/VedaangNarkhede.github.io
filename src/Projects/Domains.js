export const projectDomains = [
  ['ai-ml','AI/ML Projects'],
  ['software-engineering','Software Engineering Projects'],
  ['other','Other Domain Projects']
];

export function validProjectDomain(value) {
  return projectDomains.some(([id]) => id === value);
}

export function projectDomain(project) {
  return validProjectDomain(project.category) ? project.category : 'other';
}
