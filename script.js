// Tracks how many solver steps have been taken for the current puzzle
let stepCount = 0;

// Insert the grid container into the DOM right after the size form
const form = document.getElementById('size-form');
const gridContainer = document.createElement('div');
gridContainer.id = 'grid-container';
document.body.insertBefore(gridContainer, form.nextSibling);

// When the form is submitted, read the row/col values and rebuild the grid
form.addEventListener('submit', (e) => {
    e.preventDefault();
    const rows = parseInt(document.getElementById('rows').value);
    const cols = parseInt(document.getElementById('cols').value);
    buildGrid(rows, cols);
});

// Parse a clue string of space/comma-separated numbers into an array of positive integers.
// e.g. "3, 2 1" -> [3, 2, 1]
function parseClue(value) {
    return value
        .split(/[\s,]+/)
        .map(Number)
        .filter(n => Number.isInteger(n) && n > 0);
}

// Create a contenteditable div for entering a row or column clue.
// Column clues stack their numbers vertically (joined with newlines);
// row clues display them horizontally (joined with spaces).
// On blur or Enter, the input is parsed and normalized.
function makeClueDiv(className, label) {
    const isCol = className === 'col-clue';
    const div = document.createElement('div');
    div.className = className;
    div.contentEditable = 'true';
    div.tabIndex = 0;
    div.setAttribute('aria-label', label);

    // Normalize content when the user leaves the field
    div.addEventListener('blur', () => {
        const values = parseClue(div.innerText);
        div.innerText = values.join(isCol ? '\n' : ' ');
    });

    // Treat Enter as a confirmation rather than inserting a newline
    div.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            div.blur();
        }
    });

    return div;
}

// Find the cell element at the given zero-based row and column indices.
function getCellElement(row, col) {
    return document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
}

// Update a cell's visual state and optional step label.
// - isFilled:   true  -> cell is confirmed filled (green)
// - isUnfilled: true  -> cell is confirmed empty  (red)
// - both false         -> cell is blank (default)
// - text (optional):   if provided, displays inside the cell (e.g. a solver step number)
function updateCell(row, col, isFilled, isUnfilled, text) {
    const cell = getCellElement(row, col);
    if (!cell) return;

    // Determine the new state and reflect it in the data attribute and CSS classes
    const state = isFilled ? 'filled' : isUnfilled ? 'unfilled' : 'blank';
    cell.dataset.state = state;
    cell.classList.remove('is-filled', 'is-unfilled');
    if (isFilled) cell.classList.add('is-filled');
    if (isUnfilled) cell.classList.add('is-unfilled');

    // Set or clear the step label displayed inside the cell
    if (text !== undefined) {
        cell.dataset.step = text;
        cell.textContent = text;
    } else {
        delete cell.dataset.step;
        cell.textContent = '';
    }
}


// Return the parsed clue array for a given row index (zero-based).
// e.g. getRowClue(0) -> [3, 2, 1]
function getRowClue(row) {
    const el = document.querySelectorAll('.row-clue')[row];
    return el ? parseClue(el.innerText) : [];
}

// Return the parsed clue array for a given column index (zero-based).
// e.g. getColClue(2) -> [2, 2]
function getColClue(col) {
    const el = document.querySelectorAll('.col-clue')[col];
    return el ? parseClue(el.innerText) : [];
}

// Return the single cell state object at the given row and column from a cells array.
// e.g. getCell(cells, 2, 4) -> { row: 2, col: 4, isFilled: false, isUnfilled: true, step: null }
function getCell(cells, row, col) {
    return cells.find(c => c.row === row && c.col === col);
}

// Return the current grid dimensions read from the grid's data attributes.
// e.g. { rows: 10, cols: 10 }
function getNonogramSize() {
    const grid = document.getElementById('nonogram-grid');
    return {
        rows: parseInt(grid.dataset.rows),
        cols: parseInt(grid.dataset.cols),
    };
}

// Check whether every cell has been resolved (filled or unfilled).
// Returns false if any cell is still blank.
function isComplete() {
    const cells = document.querySelectorAll('.cell');
    return [...cells].every(cell => cell.dataset.state === 'filled' || cell.dataset.state === 'unfilled');
}

// Return an array describing the current state of every cell in the grid.
// Each object contains: row, col, isFilled, isUnfilled, and step (null if unset).
// e.g. [{ row: 0, col: 0, isFilled: true, isUnfilled: false, step: 3 }, ...]
function readNonogram() {
    const cells = document.querySelectorAll('.cell');
    return [...cells].map(cell => ({
        row: parseInt(cell.dataset.row),
        col: parseInt(cell.dataset.col),
        isFilled: cell.dataset.state === 'filled',
        isUnfilled: cell.dataset.state === 'unfilled',
        step: cell.dataset.step !== undefined ? parseInt(cell.dataset.step) : null,
    }));
}

// Build and render the nonogram grid for the given dimensions.
// The grid consists of:
//   - A top row of column clue inputs
//   - One row per puzzle row, each with a row clue input and a cell per column
//   - A controls bar with Step and Solve buttons below the grid
function buildGrid(rows, cols) {
    gridContainer.innerHTML = '';
    stepCount = 0;

    const grid = document.createElement('div');
    grid.id = 'nonogram-grid';

    // Top row: empty corner cell + one clue input per column
    const clueRow = document.createElement('div');
    clueRow.className = 'grid-row';

    const corner = document.createElement('div');
    corner.className = 'corner';
    clueRow.appendChild(corner);

    for (let c = 0; c < cols; c++) {
        clueRow.appendChild(makeClueDiv('col-clue', `Column ${c + 1} clue`));
    }
    grid.appendChild(clueRow);

    // One row per puzzle row: row clue input + one cell per column
    for (let r = 0; r < rows; r++) {
        const row = document.createElement('div');
        row.className = 'grid-row';

        row.appendChild(makeClueDiv('row-clue', `Row ${r + 1} clue`));

        for (let c = 0; c < cols; c++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            // Store the grid position and initial state as data attributes
            cell.dataset.row = r;
            cell.dataset.col = c;
            cell.dataset.state = 'blank';

            // Clicking cycles the cell: blank -> filled -> unfilled -> blank
            // After each change, check if the puzzle is now complete
            cell.addEventListener('click', () => {
                const state = cell.dataset.state;
                if (state === 'blank') updateCell(r, c, true, false);
                else if (state === 'filled') updateCell(r, c, false, true);
                else updateCell(r, c, false, false);
                updateCompletionStatus();
            });

            row.appendChild(cell);
        }

        grid.appendChild(row);
    }

    gridContainer.appendChild(grid);

    // Solver controls
    const controls = document.createElement('div');
    controls.id = 'solve-controls';

    const stepBtn = document.createElement('button');
    stepBtn.id = 'step-btn';
    stepBtn.textContent = 'Step';
    stepBtn.addEventListener('click', stepSolve);

    const solveBtn = document.createElement('button');
    solveBtn.id = 'solve-btn';
    solveBtn.textContent = 'Solve';
    solveBtn.addEventListener('click', autoSolve);

    // Store grid dimensions and initial step count as data attributes
    grid.dataset.rows = rows;
    grid.dataset.cols = cols;
    grid.dataset.steps = 0;

    controls.appendChild(stepBtn);
    controls.appendChild(solveBtn);
    gridContainer.appendChild(controls);

    // Completion status textbox — displays "Complete!" when all cells are resolved
    const statusBox = document.createElement('input');
    statusBox.id = 'completion-status';
    statusBox.type = 'text';
    statusBox.readOnly = true;
    statusBox.value = '';
    statusBox.setAttribute('aria-live', 'polite');
    gridContainer.appendChild(statusBox);
}

// Update the completion status textbox based on the current grid state.
// If complete, also hide the solver buttons since they are no longer needed.
function updateCompletionStatus() {
    const statusBox = document.getElementById('completion-status');
    const controls = document.getElementById('solve-controls');
    const complete = isComplete();
    if (statusBox) statusBox.value = complete ? 'Complete!' : '';
    if (controls) controls.style.display = complete ? 'none' : 'flex';
}

// Generate all arrangements of a line that satisfy the clue AND are consistent with
// the current known cell values (1 = filled, 0 = unfilled, null = unknown).
// Prunes during backtracking: skips branches that conflict with known values.
// e.g. generateLinePermutations([null,null,null,null,null], [3])
//        -> [[1,1,1,0,0], [0,1,1,1,0], [0,0,1,1,1]]
function generateLinePermutations(lineValues, clue) {
    const lineLength = lineValues.length;
    const results = [];
    const line = new Array(lineLength).fill(0);

    function backtrack(blockIndex, pos) {
        if (blockIndex === clue.length) {
            // No more blocks: remaining cells must all be 0 — fail if any are known filled
            for (let i = pos; i < lineLength; i++) {
                if (lineValues[i] === 1) return;
                line[i] = 0;
            }
            results.push([...line]);
            return;
        }

        const blockSize = clue[blockIndex];
        // Minimum space required for all remaining blocks (each separated by at least one gap)
        const minSpaceForRest = clue.slice(blockIndex + 1).reduce((sum, b) => sum + b + 1, 0);
        const maxStart = lineLength - minSpaceForRest - blockSize;

        for (let start = pos; start <= maxStart; start++) {
            // Each step forward adds one more cell to the gap before this block.
            // If that cell is known filled, it can't be a gap — no further starts are valid.
            if (start > pos && lineValues[start - 1] === 1) break;

            // Check that no cell in the block range is known unfilled
            let blockValid = true;
            for (let i = start; i < start + blockSize; i++) {
                if (lineValues[i] === 0) { blockValid = false; break; }
            }
            if (!blockValid) continue;

            // The cell immediately after the block is a mandatory gap (0).
            // If it's known filled, this placement is invalid.
            const sep = start + blockSize;
            if (sep < lineLength && lineValues[sep] === 1) continue;

            // Place gap (0s), block (1s), and explicitly zero the separator to clear stale values
            for (let i = pos; i < start; i++) line[i] = 0;
            for (let i = start; i < start + blockSize; i++) line[i] = 1;
            if (sep < lineLength) line[sep] = 0;
            backtrack(blockIndex + 1, sep + 1);
        }
    }

    backtrack(0, 0);
    return results;
}

// Solve a single line (row or column) given the current cell states and the clue.
// Returns an array of the same length as lineValues, where each element is:
//   1 for filled, 0 for unfilled, or null for undetermined.
// Undetermined cells are resolved only if every valid permutation agrees on their value.
function solveLine(lineValues, clue) {
    const valid = generateLinePermutations(lineValues, clue);
    const possibleValues = new Array(lineValues.length).fill(null);

    for (let i = 0; i < lineValues.length; i++) {
        const cellValue = lineValues[i];
        if (cellValue !== null) {
            possibleValues[i] = cellValue; // Already known
            continue;
        }
        const allFilled = valid.every(perm => perm[i] === 1);
        const allUnfilled = valid.every(perm => perm[i] === 0);
        if (allFilled) possibleValues[i] = 1;
        else if (allUnfilled) possibleValues[i] = 0;
    }
    // console.log('Line values:', lineValues, 'Clue:', clue, 'Valid permutations:', valid, 'Possible values:', possibleValues);
    return possibleValues;
}

// Perform a single solver step:
//   - For each row, apply the solver to the current cell states and the row clue.
//   - For each column, apply the solver to the current cell states and the column clue.
//   - Update any cells that can be definitively filled or unfilled.
//   - Increment the step counter and update the grid's data attribute.
function stepSolve() {
    const cells = readNonogram();
    const { rows, cols } = getNonogramSize();
    for (let row = 0; row < rows; row++) {
        const rowClue = getRowClue(row);
        const rowValues = cells.filter(c => c.row === row).map(c => c.isFilled ? 1 : c.isUnfilled ? 0 : null);
        const newPossibleValues = solveLine(rowValues, rowClue);
        // update the cells with the new possible values
        for (let col = 0; col < cols; col++) {
            const cell = getCell(cells, row, col);
            const cellValue = rowValues[col];
            const newValue = newPossibleValues[col];
            if (cellValue === newValue) continue; // No change for this cell
            if (newValue === 1) updateCell(row, col, true, false, stepCount + 1);
            else if (newValue === 0) updateCell(row, col, false, true, stepCount + 1);
        }
    }
    for (let col = 0; col < cols; col++) {
        const colClue = getColClue(col);
        const colValues = cells.filter(c => c.col === col).map(c => c.isFilled ? 1 : c.isUnfilled ? 0 : null);
        const newPossibleValues = solveLine(colValues, colClue);
        // update the cells with the new possible values
        for (let row = 0; row < rows; row++) {
            const cell = getCell(cells, row, col);
            const cellValue = colValues[row];
            const newValue = newPossibleValues[row];
            if (cellValue === newValue) continue; // No change for this cell
            if (newValue === 1) updateCell(row, col, true, false, stepCount + 1);
            else if (newValue === 0) updateCell(row, col, false, true, stepCount + 1);
        }
    }

    // Increment the step counter and persist it as a data attribute on the grid
    stepCount++;
    const grid = document.getElementById('nonogram-grid');
    if (grid) grid.dataset.steps = stepCount;

    if (isComplete()) updateCompletionStatus();
}

// Capture the current state of all cells as a comma-separated string.
// Used by autoSolve to detect whether a step made any progress.
function gridStateSnapshot() {
    return [...document.querySelectorAll('.cell')]
        .map(cell => cell.dataset.state)
        .join(',');
}

// Repeatedly call stepSolve until either:
//   - the puzzle is complete, or
//   - a step produces no change (solver is stuck)
function autoSolve() {
    let changed = true;
    while (changed && !isComplete()) {
        const before = gridStateSnapshot();
        stepSolve();
        changed = gridStateSnapshot() !== before;
    }
    updateCompletionStatus();
    console.log('Auto-solve finished. Complete:', isComplete());
}

