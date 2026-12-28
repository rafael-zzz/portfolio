import type { Messages } from "@/i18n/schema";

export interface SkillItem {
  /** Module id shown on the card. Not translated. */
  id: string;
  /** Key into `messages.home.skills.items` for the localized name. */
  key: keyof Messages["home"]["skills"]["items"];
}

export const coreSkills: SkillItem[] = [
  { id: "0x01", key: "systemsArchitecture" },
  { id: "0x02", key: "penetrationTesting" },
  { id: "0x03", key: "networkSecurity" },
  { id: "0x04", key: "pythonC" },
  { id: "0x05", key: "linuxAdministration" },
  { id: "0x06", key: "dockerK8s" },
];

export const learningSkills: SkillItem[] = [
  { id: "0x0A", key: "machineLearning" },
  { id: "0x0B", key: "quantumComputing" },
  { id: "0x0C", key: "formalVerification" },
];
