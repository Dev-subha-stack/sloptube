"use client";

import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { announceRelease } from "@/functions/changelog.functions";
import { LATEST_CHANGELOG } from "@/lib/changelog";
import { isPreviewHost } from "@/lib/launch/hosts";

const KEY = "sloptube-release-announced";

/** On the published site, makes sure the newest release notes went out (asked once per version per browser). */
export function ReleaseAnnouncer() {
  const announce = useServerFn(announceRelease);
  useEffect(() => {
    const version = LATEST_CHANGELOG?.version;
    if (!version || isPreviewHost(window.location.hostname)) return;
    try {
      if (localStorage.getItem(KEY) === version) return;
    } catch {
      return;
    }
    void announce()
      .then((r) => {
        if (r.published) localStorage.setItem(KEY, version);
      })
      .catch(() => undefined);
  }, [announce]);
  return null;
}
