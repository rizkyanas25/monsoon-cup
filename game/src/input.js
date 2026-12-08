// Keyboard and mouse state, read by controls.js each frame. Keys are tracked by KeyboardEvent.code
// so the layout does not matter; presses are latched until the frame reads them.

export function createInput(canvas, toPitch) {
  const input = {
    down: new Set(),
    pressed: new Set(),
    released: new Set(),
    mouse: { x: 0, y: 0, inside: false, left: false, right: false, leftClick: false, rightClick: false, rightRelease: false },
    pitchPoint: null,
  };
  const game = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
  window.addEventListener('keydown', (e) => {
    if (game.has(e.code)) e.preventDefault();
    if (!input.down.has(e.code)) input.pressed.add(e.code);
    input.down.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.down.delete(e.code);
    input.released.add(e.code);
  });
  window.addEventListener('blur', () => input.down.clear());

  const locate = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.pitchPoint = toPitch(input.mouse.x, input.mouse.y);
  };
  canvas.addEventListener('mousemove', (e) => {
    locate(e);
    input.mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    input.mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    locate(e);
    if (e.button === 0) {
      input.mouse.left = true;
      input.mouse.leftClick = true;
    }
    if (e.button === 2) {
      input.mouse.right = true;
      input.mouse.rightClick = true;
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.mouse.left = false;
    if (e.button === 2) {
      input.mouse.right = false;
      input.mouse.rightRelease = true;
    }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

/** Clears the one-frame latches after the frame has read them. */
export function endFrame(input) {
  input.pressed.clear();
  input.released.clear();
  input.mouse.leftClick = false;
  input.mouse.rightClick = false;
  input.mouse.rightRelease = false;
}

export const isDown = (input, ...codes) => codes.some((c) => input.down.has(c));
export const wasPressed = (input, ...codes) => codes.some((c) => input.pressed.has(c));
export const wasReleased = (input, ...codes) => codes.some((c) => input.released.has(c));
