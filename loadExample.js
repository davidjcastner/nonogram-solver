// Load a hardcoded example nonogram, build the grid, and populate all clues.
// Reading order matches the screenshot: row clues left-to-right top-to-bottom,
// col clues left-to-right (each stacked top-to-bottom within the cell).
function loadExample() {
  const rowClues = [
    [6],
    [1, 2, 2],
    [6],
    [5, 1],
    [2, 3],
    [2],
    [1, 3, 1, 2],
    [4],
    [2, 4],
    [8],
  ];

  const colClues = [
    [1, 2, 1, 1],
    [2, 1],
    [1, 1, 2, 1],
    [1, 4, 1],
    [1, 3, 1, 2],
    [1, 1, 1, 3],
    [3, 4],
    [3, 3],
    [1, 1, 2, 1],
    [1, 2, 1, 1],
  ];

  // Build the correctly-sized grid first, then populate the clue divs
  buildGrid(rowClues.length, colClues.length);

  // querySelectorAll returns elements in DOM order, which matches grid order
  const rowClueEls = document.querySelectorAll('.row-clue');
  const colClueEls = document.querySelectorAll('.col-clue');

  rowClues.forEach((clue, i) => {
    rowClueEls[i].innerText = clue.join(' ');
  });

  // Column clues display stacked vertically, so join with newlines
  colClues.forEach((clue, i) => {
    colClueEls[i].innerText = clue.join('\n');
  });
}

