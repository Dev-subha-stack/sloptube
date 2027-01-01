import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "@/components/ui/dialog";
import { ChatMediaViewer } from "@/components/messages/ChatMediaViewer";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("chat media controls", () => {
  it("zooms, rotates and resets images", () => {
    render(
      <Dialog open>
        <ChatMediaViewer url="/image.jpg" type="image" />
      </Dialog>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(screen.getByText("140%")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Rotate right" }));
    expect(screen.getByRole("img", { name: "Image attachment" }).style.transform).toContain(
      "rotate(90deg)",
    );
    fireEvent.click(screen.getByRole("button", { name: "Reset image view" }));
    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("seeks and changes video speed", () => {
    render(
      <Dialog open>
        <ChatMediaViewer url="/video.mp4" type="video" />
      </Dialog>,
    );
    const video = document.querySelector("video")!;
    Object.defineProperty(video, "duration", { configurable: true, value: 60 });
    fireEvent.durationChange(video);
    fireEvent.change(screen.getByRole("slider", { name: "Seek video" }), {
      target: { value: "25" },
    });
    expect(video.currentTime).toBe(25);
    fireEvent.click(screen.getByRole("button", { name: "Forward 10 seconds" }));
    expect(video.currentTime).toBe(35);
    fireEvent.change(screen.getByRole("combobox", { name: "Playback speed" }), {
      target: { value: "1.5" },
    });
    expect(video.playbackRate).toBe(1.5);
  });
});
