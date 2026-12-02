// ===== ===== ===== ===== ===== глобальные переменные

// --- КОНСТАНТЫ ---
const SQUARE_SIZE = 50;
const SQUARE_COLOR_DEFAULT = '#000';
const SQUARE_BORDER = '2px solid #f00';

// --- СОСТОЯНИЕ ---
let currentColor = SQUARE_COLOR_DEFAULT;
let squaresList = [];

// Режимы
let mode = 'draw'; // 'draw' или 'select'

// Состояние перетаскивания
let isDragging = false;
let dragStartMouse = { x: 0, y: 0 };
let draggedSquare = null;

// Состояние рамки
let isSelecting = false;
let selectStart = { x: 0, y: 0 };
let tempSelection = [];
let selectionBox = null;

// --- ЭЛЕМЕНТЫ ---
const workspace = document.getElementById('workspace');

// Массив выделенных объектов
let selectedSquares = [];

// Запуск
initControlPanel();


// ===== ===== ===== ===== ===== ФУНКЦИИ ===== ===== ===== ===== =====

// --- КНОПКИ ---
function initControlPanel() {
    const panel = document.createElement('div');
    panel.classList.add('control-panel');

    const colors = [
        { hex: '#ff0000', label: 'Красный' },
        { hex: '#00ff00', label: 'Зелёный' },
        { hex: '#0000ff', label: 'Синий' }
    ];

    colors.forEach(item => {
        const btn = document.createElement('button');
        btn.textContent = item.label;
        btn.dataset.color = item.hex;
        btn.addEventListener('click', () => setCurrentColor(item.hex));
        panel.appendChild(btn);
    });

    // Кнопка "Рисовать"
    const drawBtn = document.createElement('button');
    drawBtn.textContent = 'Рисовать';
    drawBtn.dataset.mode = 'draw';
    drawBtn.classList.add('selected-mode');
    drawBtn.addEventListener('click', () => setMode('draw'));
    panel.appendChild(drawBtn);

    // Кнопка "Курсор"
    const selectBtn = document.createElement('button');
    selectBtn.textContent = 'Курсор';
    selectBtn.dataset.mode = 'select';
    selectBtn.addEventListener('click', () => setMode('select'));
    panel.appendChild(selectBtn);

    document.body.append(panel);
    initSelectionBox();
}

function setMode(newMode) {
    mode = newMode;

    deselectAllSquares();
    tempSelection = [];
    isDragging = false;
    draggedSquare = null;
    isSelecting = false;
    if (selectionBox) selectionBox.style.display = 'none';

    document.querySelectorAll('.control-panel button').forEach(btn => {
        btn.classList.remove('selected-mode');
        btn.disabled = false;
    });

    const activeBtn = document.querySelector(`.control-panel button[data-mode="${mode}"]`);
    if (activeBtn) {
        activeBtn.classList.add('selected-mode');
    }
}

// --- ФУНКЦИИ РАБОТЫ С КВАДРАТАМИ ---
function createSquare(x, y) {
    const square = document.createElement('div');
    square.classList.add('square');
    
    square.style.width = `${SQUARE_SIZE}px`;
    square.style.height = `${SQUARE_SIZE}px`;
    square.style.backgroundColor = currentColor;
    square.style.border = SQUARE_BORDER;
    square.style.position = 'absolute';

    const offset = SQUARE_SIZE / 2;
    const rect = workspace.getBoundingClientRect();

    // Координаты так, чтобы квадрат не вылезал за края workspace (рамка workspace = 2px с каждой стороны = 4px)
    const rawX = x - rect.left - offset;
    const rawY = y - rect.top - offset;
    const finalX = Math.max(0, Math.min(rawX, rect.width - SQUARE_SIZE - 4));
    const finalY = Math.max(0, Math.min(rawY, rect.height - SQUARE_SIZE - 4));

    square.style.left = `${finalX}px`;
    square.style.top = `${finalY}px`;

    workspace.appendChild(square);

    squaresList.push({
        element: square,
        id: Date.now() + Math.random(),
        x: finalX,
        y: finalY,
        size: SQUARE_SIZE,
        color: currentColor,
        createdAt: new Date().toISOString()
    });
}

function setCurrentColor(color) {
    currentColor = color;
}

// --- ФУНКЦИИ ВЫДЕЛЕНИЯ ---
function selectSquare(squareData, append = false) {
    if (!append) deselectAllSquares();
    squareData.element.classList.add('selected');
    selectedSquares.push(squareData);
}

function deselectAllSquares() {
    selectedSquares.forEach(sq => sq.element.classList.remove('selected'));
    selectedSquares = [];
}

function initSelectionBox() {
    selectionBox = document.createElement('div');
    selectionBox.classList.add('selection-box');
    workspace.appendChild(selectionBox);
}

function isRectsOverlap(a, b) {
    return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
}

// --- ОБРАБОТЧИКИ СОБЫТИЙ ---
document.addEventListener('mousedown', function(event) {
    if (event.button !== 0) return;

    if (event.target.closest('.control-panel') || event.target === selectionBox) {
        return;
    }

    // Отключаем стандартное браузерное перетаскивание "призрака" элементов
    if (workspace.contains(event.target)) {
        event.preventDefault();
    }

    if (mode === 'draw' && workspace.contains(event.target)) {
        deselectAllSquares();
        createSquare(event.clientX, event.clientY);
        return;
    }

    if (mode === 'select' && workspace.contains(event.target)) {
        const clickedSquare = squaresList.find(sq => sq.element === event.target);

        if (clickedSquare) {
            const isAlreadySelected = selectedSquares.includes(clickedSquare);
            const append = event.shiftKey;

            if (!isAlreadySelected) {
                if (!append) {
                    deselectAllSquares();
                }
                selectSquare(clickedSquare, append);
            } else if (append) {
                clickedSquare.element.classList.remove('selected');
                const index = selectedSquares.indexOf(clickedSquare);
                if (index !== -1) {
                    selectedSquares.splice(index, 1);
                }
                if (selectedSquares.length === 0) {
                    return;
                }
            }

            isDragging = true;
            draggedSquare = clickedSquare;
            dragStartMouse.x = event.clientX;
            dragStartMouse.y = event.clientY;

            selectedSquares.forEach(sq => {
                sq.startX = parseFloat(sq.element.style.left);
                sq.startY = parseFloat(sq.element.style.top);
            });
            return;
        } else {
            isSelecting = true;
            selectStart = { x: event.clientX, y: event.clientY };
            tempSelection = [];
            deselectAllSquares();
        }
    }
});

document.addEventListener('mousemove', function(event) {
    if (mode === 'draw') {
        document.body.style.cursor = workspace.contains(event.target) ? 'crosshair' : 'default';
    }

    if (mode === 'select') {
        if (isDragging && selectedSquares.length > 0) {
            const rect = workspace.getBoundingClientRect();

            // Границы ровно по внутреннему краю рамки workspace (рамка 2px слева/справа = 4px)
            const minX = 0;
            const maxX = rect.width - SQUARE_SIZE - 4;
            const minY = 0;
            const maxY = rect.height - SQUARE_SIZE - 4;

            let deltaX = event.clientX - dragStartMouse.x;
            let deltaY = event.clientY - dragStartMouse.y;

            // Ограничиваем общее смещение по самому крайнему квадрату группы
            selectedSquares.forEach(sq => {
                if (sq.startX + deltaX < minX) {
                    deltaX = minX - sq.startX;
                } else if (sq.startX + deltaX > maxX) {
                    deltaX = maxX - sq.startX;
                }

                if (sq.startY + deltaY < minY) {
                    deltaY = minY - sq.startY;
                } else if (sq.startY + deltaY > maxY) {
                    deltaY = maxY - sq.startY;
                }
            });

            // Применяем единое безопасное смещение ко всем выделенным квадратам
            selectedSquares.forEach(sq => {
                const newX = sq.startX + deltaX;
                const newY = sq.startY + deltaY;

                sq.element.style.left = `${newX}px`;
                sq.element.style.top = `${newY}px`;
                
                const data = squaresList.find(s => s.id === sq.id);
                if (data) {
                    data.x = newX;
                    data.y = newY;
                }
            });
        }

        if (isSelecting) {
            const rect = workspace.getBoundingClientRect();
            const startX = selectStart.x - rect.left;
            const startY = selectStart.y - rect.top;
            const currentX = event.clientX - rect.left;
            const currentY = event.clientY - rect.top;

            const width = Math.abs(currentX - startX);
            const height = Math.abs(currentY - startY);
            
            selectionBox.style.left = `${Math.min(startX, currentX)}px`;
            selectionBox.style.top = `${Math.min(startY, currentY)}px`;
            selectionBox.style.width = `${width}px`;
            selectionBox.style.height = `${height}px`;
            selectionBox.style.display = 'block';

            const selectionRect = selectionBox.getBoundingClientRect();
            
            squaresList.forEach(squareData => {
                const sqRect = squareData.element.getBoundingClientRect();
                if (isRectsOverlap(sqRect, selectionRect)) {
                    if (!tempSelection.includes(squareData)) {
                        squareData.element.classList.add('selected');
                        tempSelection.push(squareData);
                    }
                } else {
                    if (tempSelection.includes(squareData)) {
                        squareData.element.classList.remove('selected');
                        const index = tempSelection.indexOf(squareData);
                        tempSelection.splice(index, 1);
                    }
                }
            });
        }
    }
});

document.addEventListener('mouseup', function() {
	if (isDragging) {
		isDragging = false;
		draggedSquare = null;
	}
	if (isSelecting) {
		isSelecting = false;
		selectedSquares = tempSelection;
		tempSelection = [];
		selectionBox.style.display = 'none';
	}
});
document.addEventListener('keydown', function(event) {
	if ((event.key === 'Delete' || event.key === 'Backspace') && mode === 'select') {
		if (selectedSquares.length > 0) {
			selectedSquares.forEach(sq => {
				sq.element.remove();
				const index = squaresList.findIndex(s => s.id === sq.id);
				if (index !== -1) {
					squaresList.splice(index, 1);
				}
			});
			selectedSquares = [];
		}
	}
});