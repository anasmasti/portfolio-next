export type World = "anas" | "muzvn00";
export const worlds: readonly World[] = ["anas", "muzvn00"];
export const parseWorld = (value: string | null | undefined): World =>
  value === "muzvn00" ? "muzvn00" : "anas";
