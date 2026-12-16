import {
  IconInstagram,
  IconLinkedIn,
  IconWhatsApp,
  IconX,
  IconYouTube,
} from "#components";

export const CONTACT_EMAIL = "info@institutobitcoin.pt";

/** The institute's profiles, listed in the header, footer and contacts page. */
export const SOCIALS = [
  {
    handle: "@ipbitcoin",
    href: "https://x.com/ipbitcoin",
    icon: IconX,
    label: "X",
  },
  {
    handle: "Instituto Português de Bitcoin",
    href: "https://www.linkedin.com/company/instituto-portugues-de-bitcoin/",
    icon: IconLinkedIn,
    label: "LinkedIn",
  },
  {
    handle: "@ipbitcoin",
    href: "https://www.youtube.com/@ipbitcoin",
    icon: IconYouTube,
    label: "YouTube",
  },
  {
    handle: "@ipbitcoin",
    href: "https://www.instagram.com/ipbitcoin/",
    icon: IconInstagram,
    label: "Instagram",
  },
  {
    handle: "Comunidade IPB",
    href: "https://chat.whatsapp.com/DWpVIfz1zuG0J1fzj4nWE5",
    icon: IconWhatsApp,
    label: "WhatsApp",
  },
];
