import React, { Suspense } from "react";
import Link from "next/link";
import { footer } from "./config";
import { Button } from "../ui/button";
import SocialMediaButtons from "../social/social-media-icons";
import { config } from "@/data/config";

function CopyrightYear() {
  const year = new Date().getFullYear();
  return <>{year}</>;
}

function Footer() {
  return (
    <footer className="flex w-full shrink-0 flex-col items-center gap-2 border-t border-border px-4 py-6 sm:flex-row md:px-6 sm:justify-between">
      <p className="text-xs text-gray-500 dark:text-gray-400">
        ©{" "}
        <Suspense fallback={null}>
          <CopyrightYear />
        </Suspense>{" "}
        {config.author}. All rights reserved.
        <br />
        Built on{" "}
        <a
          href={config.credit.repo}
          target="_blank"
          rel="noopener"
          className="underline underline-offset-4 hover:text-foreground"
        >
          {config.credit.author}&apos;s open-source 3D portfolio
        </a>{" "}
        (MIT). Design and code by {config.credit.author}.
        <br />
        Also: {config.otherSite.blurb}, at{" "}
        <a
          href={config.otherSite.url}
          target="_blank"
          rel="noopener"
          className="underline underline-offset-4 hover:text-foreground"
        >
          {config.otherSite.host}
        </a>
        .
      </p>
      <SocialMediaButtons />
      <nav className="flex gap-4 sm:gap-6 z-10">
        {footer.map((link, index) => {
          const { title, href } = link;

          return (
            <Link
              className="text-xs underline-offset-4 hover:underline"
              href={href}
              key={`l_${index}`}
            >
              <Button variant={"link"}>{title}</Button>
            </Link>
          );
        })}
      </nav>
    </footer>
  );
}

export default Footer;
