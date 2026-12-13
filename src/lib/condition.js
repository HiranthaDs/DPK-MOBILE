export function conditionGroup(value) {
  const condition = String(value || "")
    .trim()
    .toLowerCase();
  if (/used|pre[\s-]?owned|second[\s-]?hand|refurb/.test(condition))
    return "preowned";
  if (/^(brand\s*)?new$|sealed/.test(condition)) return "new";
  return "unspecified";
}
