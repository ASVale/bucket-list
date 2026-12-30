/** How many rows of each section fit, and how many are left out. */
export interface RowWindow {
  todo: number;
  done: number;
  hiddenTodo: number;
  hiddenDone: number;
}

const whole = (value: number) => (Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0);

/**
 * Share a limited number of visible rows between the two sections. The done
 * section is promised up to `minDone` rows (it is the reward, so it should
 * never be squeezed out by a long to-do list); the to-do section takes the
 * rest, and anything it does not need goes back to the done section.
 */
export function windowRows(
  todoCount: number,
  doneCount: number,
  visibleRows: number,
  minDone = 1,
): RowWindow {
  const todoTotal = whole(todoCount);
  const doneTotal = whole(doneCount);
  const room = whole(visibleRows);
  const promised = Math.min(whole(minDone), doneTotal, room);
  const todo = Math.min(todoTotal, room - promised);
  const done = Math.min(doneTotal, room - todo);
  return { todo, done, hiddenTodo: todoTotal - todo, hiddenDone: doneTotal - done };
}
