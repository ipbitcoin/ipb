/** Where a link sits on the page. Mirrors LINK_KINDS in @ipb/backend/lib. */
export type LinkKind = "featured" | "link" | "social";

/** An image ready for an <img>: optimised sources where the app has them. */
export interface LinkImage {
  src: string;
  srcset?: string;
  sizes?: string;
}

/** One link as the links page draws it. */
export interface LinkView {
  id: string;
  kind: LinkKind;
  title: string;
  subtitle?: string | null;
  href: string;
  /** A key of LINK_ICONS in @ipb/backend/lib; unknown keys draw a chain. */
  icon?: string | null;
  image?: LinkImage | null;
}
