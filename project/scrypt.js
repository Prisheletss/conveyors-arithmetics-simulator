// ===== ===== ===== ===== ===== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ===== ===== ===== ===== =====

// --- КОНСТАНТЫ ---
const SQUARE_SIZE = 50;
const SQUARE_COLOR_DEFAULT = '#000';
const SQUARE_BORDER = '2px solid #f00';
const WORLD_SIZE = 5000; // Размер внутреннего полотна 5000x5000 px

// --- СОСТОЯНИЕ ---
let currentColor = SQUARE_COLOR_DEFAULT;
let squaresList = [];
let selectedSquares = [];
let mode = 'draw'; // 'draw' или 'select'

// Камера (панорамирование и зум внутри #workspace)
let camera = {
    x: -2000,
    y: -2000,
    zoom: 1
};
let isPanning = false;
let isSpacePressed = false;
let panStart = { x: 0, y: 0 };

// Состояние перетаскивания квадратов
let isDragging = false;
let dragStartWorld = { x: 0, y: 0 };

// Состояние рамки выделения
let isSelecting = false;
let selectStartWorld = { x: 0, y: 0 };
let tempSelection = [];
let selectionBox = null;

// --- ЭЛЕМЕНТЫ ---
const workspace = document.getElementById('workspace');
let world = null;

// Запуск
initWorld();
initControlPanel();


// ===== ===== ===== ===== ===== ИНИЦИАЛИЗАЦИЯ ===== ===== ===== ===== =====

function initWorld() {
    world = document.createElement('div');
    world.id = 'canvas-world';
    world.style.width = `${WORLD_SIZE}px`;
    world.style.height = `${WORLD_SIZE}px`;
    workspace.appendChild(world);

    updateCameraTransform();
}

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

    const drawBtn = document.createElement('button');
    drawBtn.textContent = 'Рисовать';
    drawBtn.dataset.mode = 'draw';
    drawBtn.classList.add('selected-mode');
    drawBtn.addEventListener('click', () => setMode('draw'));
    panel.appendChild(drawBtn);

    const selectBtn = document.createElement('button');
    selectBtn.textContent = 'Курсор';
    selectBtn.dataset.mode = 'select';
    selectBtn.addEventListener('click', () => setMode('select'));
    panel.appendChild(selectBtn);

    // --- КНОПКА-ТРОЕТОЧИЕ И ВЫПАДАЮЩЕЕ МЕНЮ СПРАВА ---
    const menuWrapper = document.createElement('div');
    menuWrapper.classList.add('menu-wrapper');

    const menuBtn = document.createElement('button');
    menuBtn.classList.add('menu-btn');
    menuBtn.textContent = '⋮';
    menuBtn.title = 'Меню';

    const dropdown = document.createElement('div');
    dropdown.classList.add('dropdown-menu');

        const menuItems = [
        {
            label: 'Повернуть влево (-90°)',
            action: () => rotateSelectedSquares(-90)
        },
        {
            label: 'Повернуть вправо (+90°)',
            action: () => rotateSelectedSquares(90)
        },
        {
            label: 'Сбросить масштаб (100%)',
            action: () => {
                camera.zoom = 1;
                camera.x = -2000;
                camera.y = -2000;
                updateCameraTransform();
            }
        },
        {
            label: 'Очистить доску',
            action: () => {
                squaresList.forEach(sq => sq.element.remove());
                squaresList = [];
                selectedSquares = [];
            }
        }
    ];


    menuItems.forEach(item => {
        const itemBtn = document.createElement('button');
        itemBtn.classList.add('dropdown-item');
        itemBtn.textContent = item.label;
        itemBtn.addEventListener('click', () => {
            item.action();
            dropdown.classList.remove('open');
        });
        dropdown.appendChild(itemBtn);
    });

    // Разделитель и блок настройки входов/выходов
    const divider = document.createElement('div');
    divider.classList.add('dropdown-divider');
    dropdown.appendChild(divider);

    const portsForm = document.createElement('div');
    portsForm.classList.add('ports-form');

    const inRow = document.createElement('div');
    inRow.classList.add('ports-row');
    inRow.innerHTML = '<span>Входы (слева):</span>';
    const inputsCountInput = document.createElement('input');
    inputsCountInput.type = 'number';
    inputsCountInput.min = '0';
    inputsCountInput.max = '10';
    inputsCountInput.value = '1';
    inRow.appendChild(inputsCountInput);

    const outRow = document.createElement('div');
    outRow.classList.add('ports-row');
    outRow.innerHTML = '<span>Выходы (справа):</span>';
    const outputsCountInput = document.createElement('input');
    outputsCountInput.type = 'number';
    outputsCountInput.min = '0';
    outputsCountInput.max = '10';
    outputsCountInput.value = '1';
    outRow.appendChild(outputsCountInput);

    const applyBtn = document.createElement('button');
    applyBtn.classList.add('apply-ports-btn');
    applyBtn.textContent = 'Применить';

    applyBtn.addEventListener('click', () => {
        if (selectedSquares.length === 0) {
            alert('Сначала выберите кубик в режиме «Курсор»!');
            return;
        }
        const inCount = Math.max(0, Math.min(10, parseInt(inputsCountInput.value, 10) || 0));
        const outCount = Math.max(0, Math.min(10, parseInt(outputsCountInput.value, 10) || 0));

        selectedSquares.forEach(sq => {
            setSquarePorts(sq, inCount, outCount);
        });
        dropdown.classList.remove('open');
    });

    portsForm.appendChild(inRow);
    portsForm.appendChild(outRow);
    portsForm.appendChild(applyBtn);
    dropdown.appendChild(portsForm);

    menuBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        // Если выбран кубик — подставляем его текущее кол-во входов и выходов
        if (selectedSquares.length > 0) {
            inputsCountInput.value = selectedSquares[0].inputs || 0;
            outputsCountInput.value = selectedSquares[0].outputs || 0;
        }
        dropdown.classList.toggle('open');
    });

    document.addEventListener('mousedown', (event) => {
        if (!menuWrapper.contains(event.target)) {
            dropdown.classList.remove('open');
        }
    });

    menuWrapper.appendChild(menuBtn);
    menuWrapper.appendChild(dropdown);
    panel.appendChild(menuWrapper);
    // ---------------------------------------------------

    document.body.append(panel);
    initSelectionBox();
}

function initSelectionBox() {
    selectionBox = document.createElement('div');
    selectionBox.classList.add('selection-box');
    world.appendChild(selectionBox);
}


// ===== ===== ===== ===== ===== КАМЕРА И КООРДИНАТЫ ===== ===== ===== ===== =====

// Перевод координат экрана в координаты внутри #canvas-world с учётом положения #workspace
function screenToWorld(clientX, clientY) {
    const rect = workspace.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;

    return {
        x: (localX - camera.x) / camera.zoom,
        y: (localY - camera.y) / camera.zoom
    };
}

function clampCamera() {
    const rect = workspace.getBoundingClientRect();
    // Внутренний размер workspace без учёта рамки (2px с каждой стороны = 4px)
    const viewW = workspace.clientWidth;
    const viewH = workspace.clientHeight;

    // Минимальный зум, при котором полотно 5000x5000 полностью закрывает окно
    const minZoom = Math.max(viewW / WORLD_SIZE, viewH / WORLD_SIZE);
    if (camera.zoom < minZoom) {
        camera.zoom = minZoom;
    }

    const scaledW = WORLD_SIZE * camera.zoom;
    const scaledH = WORLD_SIZE * camera.zoom;

    // Не даём полотну оторваться от левого/верхнего и правого/нижнего краёв окна
    const minX = viewW - scaledW;
    const maxX = 0;
    const minY = viewH - scaledH;
    const maxY = 0;

    camera.x = Math.min(maxX, Math.max(minX, camera.x));
    camera.y = Math.min(maxY, Math.max(minY, camera.y));
}

function updateCameraTransform() {
    clampCamera();
    world.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`;
}

// ===== ===== ===== ===== ===== УПРАВЛЕНИЕ РЕЖИМАМИ И КВАДРАТАМИ ===== ===== ===== ===== =====

function setMode(newMode) {
    mode = newMode;
    deselectAllSquares();
    tempSelection = [];
    isDragging = false;
    isSelecting = false;
    if (selectionBox) selectionBox.style.display = 'none';

    document.querySelectorAll('.control-panel button').forEach(btn => {
        btn.classList.remove('selected-mode');
        btn.disabled = false;
    });

    const activeBtn = document.querySelector(`.control-panel button[data-mode="${mode}"]`);
    if (activeBtn) activeBtn.classList.add('selected-mode');

    updateCursor();
}

function updateCursor() {
    if (isPanning) {
        workspace.style.cursor = 'grabbing';
    } else if (isSpacePressed) {
        workspace.style.cursor = 'grab';
    } else if (mode === 'draw') {
        workspace.style.cursor = 'crosshair';
    } else {
        workspace.style.cursor = 'default';
    }
}

function createSquare(clientX, clientY) {
    const square = document.createElement('div');
    square.classList.add('square');
    
    square.style.width = `${SQUARE_SIZE}px`;
    square.style.height = `${SQUARE_SIZE}px`;
    square.style.backgroundColor = currentColor;
    square.style.border = SQUARE_BORDER;
    square.style.position = 'absolute';

    const worldPos = screenToWorld(clientX, clientY);
    const offset = SQUARE_SIZE / 2;

    const finalX = Math.max(0, Math.min(worldPos.x - offset, WORLD_SIZE - SQUARE_SIZE));
    const finalY = Math.max(0, Math.min(worldPos.y - offset, WORLD_SIZE - SQUARE_SIZE));

    square.style.left = `${finalX}px`;
    square.style.top = `${finalY}px`;

    world.appendChild(square);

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

function setSquarePorts(squareData, inputsCount, outputsCount) {
    squareData.inputs = inputsCount;
    squareData.outputs = outputsCount;

    // Удаляем старые точки, если они уже были у этого кубика
    squareData.element.querySelectorAll('.port').forEach(p => p.remove());

    const PORT_STEP = 14; // Фиксированное расстояние между центрами соседних точек (в пикселях)
    const centerY = SQUARE_SIZE / 2;

    function renderPorts(count, type) {
        if (count <= 0) return;

        // Общая высота всего ряда точек от первой до последней
        const totalSpan = (count - 1) * PORT_STEP;
        // Координата самой верхней точки, чтобы весь ряд был отцентрирован по середине квадрата
        const startY = centerY - totalSpan / 2;

        for (let i = 0; i < count; i++) {
            const port = document.createElement('div');
            port.classList.add('port', type === 'in' ? 'port-in' : 'port-out');
            port.dataset.type = type;
            port.dataset.index = i;
            port.style.top = `${startY + i * PORT_STEP}px`;
            squareData.element.appendChild(port);
        }
    }

    renderPorts(inputsCount, 'in');
    renderPorts(outputsCount, 'out');
}


function setCurrentColor(color) {
    currentColor = color;
}

function rotateSelectedSquares(deltaAngle) {
    if (selectedSquares.length === 0) return;

    selectedSquares.forEach(sq => {
        sq.rotation = ((sq.rotation || 0) + deltaAngle) % 360;
        sq.element.style.transform = `rotate(${sq.rotation}deg)`;
    });
}


function selectSquare(squareData, append = false) {
    if (!append) deselectAllSquares();
    squareData.element.classList.add('selected');
    selectedSquares.push(squareData);
}

function deselectAllSquares() {
    selectedSquares.forEach(sq => sq.element.classList.remove('selected'));
    selectedSquares = [];
}

function isRectsOverlap(a, b) {
    return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
}


// ===== ===== ===== ===== ===== ОБРАБОТЧИКИ СОБЫТИЙ ===== ===== ===== ===== =====

// Зум колёсиком мыши внутри рабочей области относительно курсора
workspace.addEventListener('wheel', function(event) {
    event.preventDefault();

    const rect = workspace.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;

    const zoomFactor = event.deltaY < 0 ? 1.1 : 0.9;
    const newZoom = Math.min(Math.max(camera.zoom * zoomFactor, 0.2), 3);

    camera.x = mouseX - (mouseX - camera.x) * (newZoom / camera.zoom);
    camera.y = mouseY - (mouseY - camera.y) * (newZoom / camera.zoom);
    camera.zoom = newZoom;

    updateCameraTransform();
}, { passive: false });

document.addEventListener('mousedown', function(event) {
    if (event.target.closest('.control-panel') || event.target === selectionBox) {
        return;
    }

    // Панорамирование: зажатое колёсико мыши ИЛИ Пробел + ЛКМ внутри workspace
    if (workspace.contains(event.target) && (event.button === 1 || (event.button === 0 && isSpacePressed))) {
        event.preventDefault();
        isPanning = true;
        panStart.x = event.clientX - camera.x;
        panStart.y = event.clientY - camera.y;
        updateCursor();
        return;
    }

    if (event.button !== 0) return;

    if (workspace.contains(event.target)) {
        event.preventDefault();
    }

    if (mode === 'draw' && workspace.contains(event.target)) {
        deselectAllSquares();
        createSquare(event.clientX, event.clientY);
        return;
    }

    if (mode === 'select' && workspace.contains(event.target)) {
        const squareEl = event.target.closest('.square');
	const clickedSquare = squaresList.find(sq => sq.element === squareEl);


        if (clickedSquare) {
            const isAlreadySelected = selectedSquares.includes(clickedSquare);
            const append = event.shiftKey;

            if (!isAlreadySelected) {
                if (!append) deselectAllSquares();
                selectSquare(clickedSquare, append);
            } else if (append) {
                clickedSquare.element.classList.remove('selected');
                const index = selectedSquares.indexOf(clickedSquare);
                if (index !== -1) selectedSquares.splice(index, 1);
                if (selectedSquares.length === 0) return;
            }

            isDragging = true;
            dragStartWorld = screenToWorld(event.clientX, event.clientY);

            selectedSquares.forEach(sq => {
                sq.startX = sq.x;
                sq.startY = sq.y;
            });
            return;
        } else {
            isSelecting = true;
            selectStartWorld = screenToWorld(event.clientX, event.clientY);
            tempSelection = [];
            deselectAllSquares();
        }
    }
});

document.addEventListener('mousemove', function(event) {
    if (isPanning) {
        camera.x = event.clientX - panStart.x;
        camera.y = event.clientY - panStart.y;
        updateCameraTransform();
        return;
    }

    if (mode === 'select') {
        if (isDragging && selectedSquares.length > 0) {
            const currentWorld = screenToWorld(event.clientX, event.clientY);
            const minX = 0;
            const maxX = WORLD_SIZE - SQUARE_SIZE;
            const minY = 0;
            const maxY = WORLD_SIZE - SQUARE_SIZE;

            let deltaX = currentWorld.x - dragStartWorld.x;
            let deltaY = currentWorld.y - dragStartWorld.y;

            selectedSquares.forEach(sq => {
                if (sq.startX + deltaX < minX) deltaX = minX - sq.startX;
                else if (sq.startX + deltaX > maxX) deltaX = maxX - sq.startX;

                if (sq.startY + deltaY < minY) deltaY = minY - sq.startY;
                else if (sq.startY + deltaY > maxY) deltaY = maxY - sq.startY;
            });

            selectedSquares.forEach(sq => {
                const newX = sq.startX + deltaX;
                const newY = sq.startY + deltaY;

                sq.element.style.left = `${newX}px`;
                sq.element.style.top = `${newY}px`;
                sq.x = newX;
                sq.y = newY;
            });
        }

        if (isSelecting) {
const currentWorld = screenToWorld(event.clientX, event.clientY);
const left = Math.min(selectStartWorld.x, currentWorld.x);
const top = Math.min(selectStartWorld.y, currentWorld.y);
const width = Math.abs(currentWorld.x - selectStartWorld.x);
const height = Math.abs(currentWorld.y - selectStartWorld.y);
selectionBox.style.left = `${left}px`;
selectionBox.style.top = `${top}px`;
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
if (isPanning) {
isPanning = false;
updateCursor();
}
if (isDragging) {
isDragging = false;
}
if (isSelecting) {
isSelecting = false;
selectedSquares = tempSelection;
tempSelection = [];
selectionBox.style.display = 'none';
}
});
document.addEventListener('keydown', function(event) {
if (event.code === 'Space' && !isSpacePressed) {
isSpacePressed = true;
updateCursor();
}
if ((event.key === 'Delete' || event.key === 'Backspace') && mode === 'select') {
if (selectedSquares.length > 0) {
selectedSquares.forEach(sq => {
sq.element.remove();
const index = squaresList.findIndex(s => s.id === sq.id);
if (index !== -1) squaresList.splice(index, 1);
});
selectedSquares = [];
}
}
if (mode === 'select' && selectedSquares.length > 0 && event.target.tagName !== 'INPUT') {
        if (event.code === 'KeyQ') {
            rotateSelectedSquares(-90);
        } else if (event.code === 'KeyE') {
            rotateSelectedSquares(90);
        }
    }
});
document.addEventListener('keyup', function(event) {
if (event.code === 'Space') {
isSpacePressed = false;
updateCursor();
}
});