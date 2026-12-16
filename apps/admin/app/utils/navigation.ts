import { COLLECTIONS } from "./collections";

export interface NavItem {
  label: string;
  to: string;
}

export interface NavSection {
  label: string;
  items: NavItem[];
  defaultCollapsed?: boolean;
}

export const NAV_SECTIONS: NavSection[] = [
  {
    defaultCollapsed: true,
    items: Object.entries(COLLECTIONS).map(([key, def]) => ({
      label: def.label,
      to: `/c/${key}`,
    })),
    label: "Coleções",
  },
  {
    items: [{ label: "Links", to: "/links" }],
    label: "Links",
  },
  {
    items: [{ label: "Ideias", to: "/social" }],
    label: "Redes Sociais",
  },
  {
    items: [{ label: "Quadro", to: "/tasks" }],
    label: "Tarefas",
  },
  {
    items: [{ label: "Rede", to: "/playground" }],
    label: "Playground",
  },
];
