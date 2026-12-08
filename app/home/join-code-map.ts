// Mock join-code catalog. These codes must never be bundled into client code;
// the real implementation should look up a section by code in PostgreSQL.
export const JOIN_CODE_TO_SECTION: Record<string, string> = {
  P201S1: "cpe201-sec1",
  P101L2: "cpe101-lab2",
  P301S1: "cpe301-sec1",
};

export function findSectionIdByJoinCode(code: string): string | undefined {
  return JOIN_CODE_TO_SECTION[code.trim().toUpperCase()];
}
