import { describe, expect, it } from "vitest";
import {
  announcementLive, announcementMedia, COMMENT_QUARANTINE_DAYS, formatPrice, googleFormProblem, GRANT_DURATIONS, notificationExpired,
  parsePrice, PLAN_TIERS, tenureBadge, timeoutAllows, timeoutMinutes, uploadLimitBytes,
} from "@/lib/premium/rules";

describe("Slop+", () => {
  it("uploads are 200 MB with Slop+ and 100 MB without", () => {
    expect(uploadLimitBytes(true)).toBe(209_715_200);
    expect(uploadLimitBytes(false)).toBe(104_857_600);
  });
  it("starts at $5, $15, $30 and $50", () => {
    expect(PLAN_TIERS.map((p) => formatPrice(p.defaultCents))).toEqual(["$5", "$15", "$30", "$50"]);
    expect(PLAN_TIERS.map((p) => p.label)).toEqual(["1 Month", "3 Months", "6 Months", "1 Year"]);
  });
  it("free gifts last 1 day, 1 week, 1, 3, 6 months or 1 year", () => {
    expect(GRANT_DURATIONS.map((d) => d.days)).toEqual([1, 7, 30, 90, 180, 365]);
  });
  it("badges change at 1, 3, 6 and 12 months", () => {
    expect([0, 29, 30, 90, 180, 365].map(tenureBadge)).toEqual(["Slop+", "Slop+", "Slop+ 1M", "Slop+ 3M", "Slop+ 6M", "Slop+ 1Y"]);
  });
  it("owner prices must be real amounts", () => {
    expect(parsePrice("7.50")).toBe(750);
    expect(parsePrice("-1")).toBeNull();
    expect(parsePrice("abc")).toBeNull();
  });
});

describe("timeouts", () => {
  it("tier 1 blocks uploads only", () => {
    expect([timeoutAllows(1, "watch"), timeoutAllows(1, "comment"), timeoutAllows(1, "upload")]).toEqual([true, true, false]);
  });
  it("tier 2 blocks comments and uploads", () => {
    expect([timeoutAllows(2, "watch"), timeoutAllows(2, "comment"), timeoutAllows(2, "upload")]).toEqual([true, false, false]);
  });
  it("tier 3 blocks everything", () => {
    expect([timeoutAllows(3, "watch"), timeoutAllows(3, "comment"), timeoutAllows(3, "upload")]).toEqual([false, false, false]);
  });
  it("takes custom minutes, hours and days", () => {
    expect(timeoutMinutes(45, "minutes")).toBe(45);
    expect(timeoutMinutes(2, "hours")).toBe(120);
    expect(timeoutMinutes(3, "days")).toBe(4320);
    expect(timeoutMinutes(0, "days")).toBeNull();
  });
});

describe("announcements, applications and cleanup", () => {
  it("takes PNG and JPG pictures and MP4 under 100 MB", () => {
    expect(announcementMedia({ type: "image/png", size: 1000 })).toMatchObject({ ok: true, kind: "image" });
    expect(announcementMedia({ type: "video/mp4", size: 99 * 1024 * 1024 })).toMatchObject({ ok: true, kind: "video" });
    expect(announcementMedia({ type: "video/mp4", size: 100 * 1024 * 1024 }).ok).toBe(false);
    expect(announcementMedia({ type: "image/gif", size: 1000 }).ok).toBe(false);
  });
  it("shows only between its start and end times", () => {
    const now = Date.parse("2026-12-02T12:00:00Z");
    expect(announcementLive({ active: true, starts_at: "2026-12-03T00:00:00Z" }, now)).toBe(false);
    expect(announcementLive({ active: true, expires_at: "2026-12-02T11:00:00Z" }, now)).toBe(false);
    expect(announcementLive({ active: true, starts_at: "2026-12-01T00:00:00Z", expires_at: "2026-12-05T00:00:00Z" }, now)).toBe(true);
  });
  it("accepts only Google Forms links", () => {
    expect(googleFormProblem("https://forms.gle/abc123")).toBeNull();
    expect(googleFormProblem("https://evil.example/forms")).not.toBeNull();
  });
  it("deletes seen notifications after 24 hours and keeps unseen ones", () => {
    const now = Date.parse("2026-12-02T12:00:00Z");
    expect(notificationExpired({ read: true, read_at: "2026-12-01T11:00:00Z" }, now)).toBe(true);
    expect(notificationExpired({ read: true, read_at: "2026-12-02T01:00:00Z" }, now)).toBe(false);
    expect(notificationExpired({ read: false, read_at: null }, now)).toBe(false);
  });
  it("keeps removed comments for 30 days", () => {
    expect(COMMENT_QUARANTINE_DAYS).toBe(30);
  });
});
