export function formatTemplate(template: string | null | undefined, variables: Record<string, string>): string {
  if (!template) return "";
  let result = template;
  for (const [key, value] of Object.entries(variables)) {
    result = result.replaceAll(`{${key}}`, value || "N/A");
  }
  return result;
}
