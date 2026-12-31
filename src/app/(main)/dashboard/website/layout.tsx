import type { ReactNode } from "react";

import { WebsiteFrame } from "./_components/website-frame";

export default function WebsiteSettingsLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <WebsiteFrame>{children}</WebsiteFrame>;
}
