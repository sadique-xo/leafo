import NextLink from "next/link";
import type { ComponentProps } from "react";

/** next/link with prefetch off by default, to keep Vercel request counts low. */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
