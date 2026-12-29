// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { readFileSync, statSync } from "node:fs";
import { Chat } from "./Chat";
import { Marquee } from "./Marquee";
import { MeBar } from "./MeBar";
import { YouTubePlayer } from "./YouTubePlayer";
import { initialState, roomStore } from "../lib/store";
import { ROOMS } from "../lib/rooms";

afterEach(() => {
  cleanup();
  roomStore.setState(() => initialState);
  vi.unstubAllGlobals();
});

it("labels playback, chat and vote controls with their visible counts", () => {
  roomStore.setState((s) => ({ ...s, awesomesThisSpin: 3, lamesThisSpin: 1 }));
  render(<><MeBar /><Marquee /><Chat /></>);
  for (const name of [/^mute$/i, /send message/i, /vote awesome.*3/i, /vote lame.*1/i]) {
    expect(screen.getByRole("button", { name })).toBeTruthy();
  }
});

it("serves a thumbnail for the saved avatar and lightweight art for every room", () => {
  render(<MeBar />);
  const avatar = screen.getByRole("img").getAttribute("src");
  expect(statSync("public" + avatar).size).toBeLessThan(50_000);
  for (const room of ROOMS) {
    for (const path of [room.background, room.backgroundPortrait]) {
      expect(statSync("public" + path).size).toBeLessThan(500_000);
    }
  }
});

it("lists every public room in the advertised sitemap", () => {
  const site = "https://turntable-fm.vercel.app";
  expect(readFileSync("public/robots.txt", "utf8")).toContain(`Sitemap: ${site}/sitemap.xml`);
  const sitemap = readFileSync("public/sitemap.xml", "utf8");
  for (const room of ROOMS) expect(sitemap).toContain(`<loc>${site}/r/${room.id}</loc>`);
});

it("waits for a track and plays the latest selection when YouTube becomes ready", async () => {
  const loadVideoById = vi.fn();
  const destroy = vi.fn();
  let ready!: () => void;
  const Player = vi.fn(function (_el, { events }) {
    ready = events.onReady;
    return { loadVideoById, destroy, setVolume: vi.fn() };
  });
  vi.stubGlobal("YT", { Player });
  await act(async () => { render(<YouTubePlayer />); });
  expect(Player).not.toHaveBeenCalled();
  for (const videoId of ["first", "second"]) {
    await act(async () => {
      roomStore.setState((s) => ({ ...s, currentTrack: { videoId, title: videoId } }));
    });
  }
  expect(Player).toHaveBeenCalledTimes(1);
  expect(loadVideoById).not.toHaveBeenCalled();
  act(() => ready());
  expect(loadVideoById).toHaveBeenCalledWith({ videoId: "second", startSeconds: 0 });
  act(() => { roomStore.setState(() => initialState); });
  expect(destroy).toHaveBeenCalledOnce();
});
