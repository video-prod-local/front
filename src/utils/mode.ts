import type { CatalogModel, ModeSpec } from '../types/catalog.ts';

// Espelha a escolha de modo do backend (catalog/plan.ts) para a UI saber quais
// slots de mídia mostrar ANTES da resposta do /catalog/plan.
export function pickMode(model: CatalogModel, roles: string[]): { mode: ModeSpec; missingMedia: string[] } {
  const uniqueRoles = [...new Set(roles)];
  const roleSet = new Set(uniqueRoles);

  const missingOf = (mode: ModeSpec) =>
    mode.media.filter((slot) => slot.required && !roleSet.has(slot.role)).map((slot) => slot.role);

  const exact = model.modes.filter((mode) => {
    const allowed = new Set(mode.media.map((slot) => slot.role));
    const required = mode.media.filter((slot) => slot.required).map((slot) => slot.role);
    return uniqueRoles.every((role) => allowed.has(role)) && required.every((role) => roleSet.has(role));
  });

  if (exact.length > 0) {
    const sorted = [...exact].sort((a, b) => {
      if (model.defaultMode && a.id === model.defaultMode && b.id !== model.defaultMode) return -1;
      if (model.defaultMode && b.id === model.defaultMode && a.id !== model.defaultMode) return 1;
      return uniqueRoles.length === 0 ? a.media.length - b.media.length : b.media.length - a.media.length;
    });
    const chosen = sorted[0] as ModeSpec;
    return { mode: chosen, missingMedia: [] };
  }

  if (uniqueRoles.length === 0) {
    const fallback = model.modes.find((mode) => mode.id === model.defaultMode) ?? (model.modes[0] as ModeSpec);
    return { mode: fallback, missingMedia: missingOf(fallback) };
  }

  const partial = model.modes
    .filter((mode) => {
      const allowed = new Set(mode.media.map((slot) => slot.role));
      return uniqueRoles.every((role) => allowed.has(role));
    })
    .sort((a, b) => b.media.length - a.media.length);

  const closest = partial[0];
  if (closest) return { mode: closest, missingMedia: missingOf(closest) };

  // Nenhum modo aceita as mídias atuais: volta para o modo padrão (a UI não
  // envia roles inválidos ao /catalog/plan — ver GenerateWizard).
  const fallback = model.modes.find((mode) => mode.id === model.defaultMode) ?? (model.modes[0] as ModeSpec);
  return { mode: fallback, missingMedia: missingOf(fallback) };
}

/** Papéis aceitos por algum modo do modelo (ignora mídias pendentes que não servem para ele). */
export function allowedRoles(model: CatalogModel): Set<string> {
  const roles = new Set<string>();
  for (const mode of model.modes) for (const slot of mode.media) roles.add(slot.role);
  return roles;
}
