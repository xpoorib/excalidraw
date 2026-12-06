import React from "react";
import { expect } from "vitest";

import { KEYS, reseed } from "@excalidraw/common";

import { Excalidraw } from "../index";

import { Keyboard, Pointer, UI } from "./helpers/ui";
import { render, unmountComponent } from "./test-utils";

unmountComponent();

beforeEach(() => {
  localStorage.clear();
  reseed(7);
});

// normalize an angle into [0, 2π) so assertions don't depend on the sign of
// the input
const normAngle = (a: number) =>
  ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

// selecting via `h.setState` leaves stale `selectedElementIds` in this harness,
// so use the same pointer-based selection the rest of the suite uses
const mouse = new Pointer("mouse");

describe("keyboard rotation", () => {
  it("rotates a single selection 90° clockwise with ]", async () => {
    await render(<Excalidraw handleKeyboardGlobally />);
    const rect = UI.createElement("rectangle", {
      x: 100,
      y: 100,
      width: 200,
      height: 100,
    });
    mouse.select(rect);

    const anchorBefore = { x: rect.x, y: rect.y };

    React.act(() => {
      Keyboard.keyPress(KEYS.BRACKET_CLOSE);
    });

    expect(normAngle(rect.angle)).toBeCloseTo(normAngle(Math.PI / 2));
    // rotating about its own center leaves the anchor point untouched
    expect(rect.x).toBeCloseTo(anchorBefore.x);
    expect(rect.y).toBeCloseTo(anchorBefore.y);
  });

  it("rotates a single selection 90° counter-clockwise with [", async () => {
    await render(<Excalidraw handleKeyboardGlobally />);
    const rect = UI.createElement("rectangle", {
      x: 100,
      y: 100,
      width: 200,
      height: 100,
    });
    mouse.select(rect);

    React.act(() => {
      Keyboard.keyPress(KEYS.BRACKET_OPEN);
    });

    expect(normAngle(rect.angle)).toBeCloseTo(normAngle(-Math.PI / 2));
  });

  it("uses the 15° lock step when shift is held", async () => {
    await render(<Excalidraw handleKeyboardGlobally />);
    const rect = UI.createElement("rectangle", {
      x: 100,
      y: 100,
      width: 200,
      height: 100,
    });
    mouse.select(rect);

    React.act(() => {
      Keyboard.withModifierKeys({ shift: true }, () => {
        Keyboard.keyPress(KEYS.BRACKET_CLOSE);
      });
    });

    expect(normAngle(rect.angle)).toBeCloseTo(normAngle(Math.PI / 12));
  });

  it("rotates a multi-element selection about their shared center", async () => {
    await render(<Excalidraw handleKeyboardGlobally />);
    const a = UI.createElement("rectangle", {
      x: 0,
      y: 0,
      width: 100,
      height: 100,
    });
    const b = UI.createElement("rectangle", {
      x: 300,
      y: 0,
      width: 100,
      height: 100,
    });
    mouse.select([a, b]);

    const center = (el: {
      x: number;
      y: number;
      width: number;
      height: number;
    }) => ({ x: el.x + el.width / 2, y: el.y + el.height / 2 });
    const a0 = center(a.get());
    const b0 = center(b.get());
    const cxBefore = (a0.x + b0.x) / 2;
    const cyBefore = (a0.y + b0.y) / 2;

    React.act(() => {
      Keyboard.keyPress(KEYS.BRACKET_CLOSE);
    });

    expect(normAngle(a.angle)).toBeCloseTo(normAngle(Math.PI / 2));
    expect(normAngle(b.angle)).toBeCloseTo(normAngle(Math.PI / 2));

    // the shared center is the rotation axis, so it must not move
    const a1 = center(a.get());
    const b1 = center(b.get());
    expect((a1.x + b1.x) / 2).toBeCloseTo(cxBefore);
    expect((a1.y + b1.y) / 2).toBeCloseTo(cyBefore);
  });

  it("keeps bound arrows bound and updates them", async () => {
    await render(<Excalidraw handleKeyboardGlobally />);
    const rectangle = UI.createElement("rectangle", {
      width: 200,
      height: 100,
    });
    const arrow = UI.createElement("arrow", {
      x: -80,
      y: 50,
      width: 85,
      height: 0,
    });

    expect(arrow.endBinding?.elementId).toEqual(rectangle.id);

    mouse.select(rectangle);
    React.act(() => {
      Keyboard.keyPress(KEYS.BRACKET_CLOSE);
    });

    // rotating the container keeps the bound arrow bound to it
    expect(arrow.endBinding?.elementId).toEqual(rectangle.id);
    expect(normAngle(rectangle.angle)).toBeCloseTo(normAngle(Math.PI / 2));
  });

  it("is a single undo step", async () => {
    await render(<Excalidraw handleKeyboardGlobally />);
    const rect = UI.createElement("rectangle", {
      x: 100,
      y: 100,
      width: 200,
      height: 100,
    });
    mouse.select(rect);

    React.act(() => {
      Keyboard.keyPress(KEYS.BRACKET_CLOSE);
    });
    expect(normAngle(rect.angle)).toBeCloseTo(normAngle(Math.PI / 2));

    React.act(() => {
      Keyboard.undo();
    });
    expect(normAngle(rect.angle)).toBeCloseTo(0);
  });
});

test("unselected bound arrow updates when rotating its target element", async () => {
  await render(<Excalidraw />);
  const rectangle = UI.createElement("rectangle", {
    width: 200,
    height: 100,
  });
  const arrow = UI.createElement("arrow", {
    x: -80,
    y: 50,
    width: 85,
    height: 0,
  });

  expect(arrow.endBinding?.elementId).toEqual(rectangle.id);

  UI.rotate(rectangle, [60, 36], { shift: true });

  expect(arrow.endBinding?.elementId).toEqual(rectangle.id);
  expect(arrow.x).toBeCloseTo(-80);
  expect(arrow.y).toBeCloseTo(50);
  expect(arrow.width).toBeCloseTo(132.491, 1);
  expect(arrow.height).toBeCloseTo(82.267, 1);
});

test("unselected bound arrows update when rotating their target elements", async () => {
  await render(<Excalidraw />);
  const ellipse = UI.createElement("ellipse", {
    x: 0,
    y: 80,
    width: 300,
    height: 120,
  });
  const ellipseArrow = UI.createElement("arrow", {
    x: -10,
    y: 80,
    width: 50,
    height: 60,
  });
  const text = UI.createElement("text", {
    position: 220,
  });
  await UI.editText(text, "test");
  const textArrow = UI.createElement("arrow", {
    x: 360,
    y: 300,
    width: -140,
    height: -60,
  });

  expect(ellipseArrow.endBinding?.elementId).toEqual(ellipse.id);
  expect(textArrow.endBinding?.elementId).toEqual(text.id);

  UI.rotate([ellipse, text], [-82, 23], { shift: true });

  expect(ellipseArrow.endBinding?.elementId).toEqual(ellipse.id);
  expect(ellipseArrow.x).toEqual(-10);
  expect(ellipseArrow.y).toEqual(80);
  expect(ellipseArrow.points[0]).toEqual([0, 0]);
  expect(ellipseArrow.points[1][0]).toBeCloseTo(66.317, 1);
  expect(ellipseArrow.points[1][1]).toBeCloseTo(144.38, 1);

  expect(textArrow.endBinding?.elementId).toEqual(text.id);
  expect(textArrow.x).toEqual(360);
  expect(textArrow.y).toEqual(300);
  expect(textArrow.points[0]).toEqual([0, 0]);
  expect(textArrow.points[1][0]).toBeCloseTo(-95.4635969899922, 0);
  expect(textArrow.points[1][1]).toBeCloseTo(-126.8785027399889, 0);
});
