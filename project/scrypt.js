// ===== ===== ===== ===== ===== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ===== ===== ===== ===== =====

// --- КОНСТАНТЫ ---
const SQUARE_SIZE = 50;
const SQUARE_COLOR_DEFAULT = '#000';
const SQUARE_BORDER = '2px solid #f00';
const WORLD_SIZE = 5000; // Размер внутреннего полотна 5000x5000 px
const SVG_NS = ['http:', '', 'www.w3.org', '2000', 'svg'].join('/');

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
// Состояние проводов (соединений)
let svgLayer = null;
let connections = []; // { id, fromSquareId, fromPortIndex, toSquareId, toPortIndex, pathElement }
let isConnecting = false;
let connectStartPort = null; // { squareId, type, index, element }
let tempWirePath = null;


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

    // Создаём SVG-слой для проводов
    svgLayer = document.createElementNS(SVG_NS, 'svg');
    svgLayer.id = 'connections-layer';
    world.appendChild(svgLayer);

    updateCameraTransform();
}


function initControlPanel() {
    const panel = document.createElement('div');
    panel.classList.add('control-panel');

    const colors = [
        { hex: '#ff0000', label: 'Красный' },
        { hex: '#00ff00', label: 'Зелёный' },
        { hex: '#ffffff', label: 'Белый' },
        { hex: '#000000', label: 'Чёрный' }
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
		connections.forEach(c => c.pathElement.remove());
		connections = [];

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
    // --- НАСТРОЙКА СКОРОСТИ ГЕНЕРАЦИИ ДЛЯ БЕЛОГО КВАДРАТА ---
    const rateRow = document.createElement('div');
    rateRow.classList.add('ports-row');
    rateRow.innerHTML = '<span>Скорость (/мин):</span>';
    const rateInput = document.createElement('input');
    rateInput.type = 'number';
    rateInput.min = '0';
    rateInput.max = '6000';
    rateInput.value = '60';
    rateRow.appendChild(rateInput);

    const applyRateBtn = document.createElement('button');
    applyRateBtn.classList.add('apply-ports-btn');
    applyRateBtn.textContent = 'Задать скорость';
    applyRateBtn.addEventListener('click', () => {
        const newRate = Math.max(0, parseFloat(rateInput.value) || 0);
        selectedSquares.forEach(sq => {
            if (sq.color === '#ffffff') {
                sq.ratePerMinute = newRate;
            }
        });
        dropdown.classList.remove('open');
    });

    portsForm.appendChild(rateRow);
    portsForm.appendChild(applyRateBtn);
    // -------------------------------------------------------

    dropdown.appendChild(portsForm);

    const colorDivider = document.createElement('div');
    colorDivider.classList.add('dropdown-divider');
    dropdown.appendChild(colorDivider);

    const colorSection = document.createElement('div');
    colorSection.classList.add('color-picker-section');
    colorSection.innerHTML = '<span>Цвет квадрата:</span>';

    const swatchesRow = document.createElement('div');
    swatchesRow.classList.add('color-swatches');

    colors.forEach(item => {
        const swatchBtn = document.createElement('button');
        swatchBtn.classList.add('color-swatch-btn');
        swatchBtn.style.backgroundColor = item.hex;
        swatchBtn.title = item.label;
        swatchBtn.addEventListener('click', () => {
            changeSelectedSquaresColor(item.hex);
            dropdown.classList.remove('open');
        });
        swatchesRow.appendChild(swatchBtn);
    });

    colorSection.appendChild(swatchesRow);
    dropdown.appendChild(colorSection);

    menuBtn.addEventListener('click', (event) => {
        event.stopPropagation();

            const hasWhite = selectedSquares.some(sq => sq.color === '#ffffff');
            rateInput.disabled = !hasWhite;
            applyRateBtn.disabled = !hasWhite;
            if (hasWhite) {
                const whiteSq = selectedSquares.find(sq => sq.color === '#ffffff');
                rateInput.value = whiteSq.ratePerMinute ?? 60;
            }

        if (selectedSquares.length > 0) {
            inputsCountInput.value = selectedSquares[0].inputs || 0;
            outputsCountInput.value = selectedSquares[0].outputs || 0;

            const hasWhiteOrBlack = selectedSquares.some(
                sq => sq.color === '#ffffff' || sq.color === '#000000'
            );
            const hasRed = selectedSquares.some(sq => sq.color === '#ff0000');
            const hasGreen = selectedSquares.some(sq => sq.color === '#00ff00');

            inputsCountInput.disabled = hasWhiteOrBlack || hasRed;
            outputsCountInput.disabled = hasWhiteOrBlack || hasGreen;
            applyBtn.disabled = hasWhiteOrBlack;

            dropdown.querySelectorAll('.color-swatch-btn').forEach(btn => {
                btn.disabled = hasWhiteOrBlack;
            });
        } else {
            inputsCountInput.disabled = false;
            outputsCountInput.disabled = false;
            applyBtn.disabled = false;
            dropdown.querySelectorAll('.color-swatch-btn').forEach(btn => {
                btn.disabled = false;
            });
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

workspace.addEventListener('contextmenu', function(event) {
    event.preventDefault();
});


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
    const createdSq = squaresList[squaresList.length - 1];
    if (currentColor === '#ffffff') {
        setSquarePorts(createdSq, 0, 1);
        createdSq.resources = 0;
        createdSq.ratePerMinute = 60; // Скорость по умолчанию: 60 в мин (1 в сек)

        const label = document.createElement('div');
        label.classList.add('resource-label');
        label.textContent = '0';
        createdSq.element.appendChild(label);
        createdSq.resourceLabel = label;
    } else if (currentColor === '#000000') {
        setSquarePorts(createdSq, 1, 0);
    } else if (currentColor === '#ff0000') {
        setSquarePorts(createdSq, 1, 1);
    } else if (currentColor === '#00ff00') {
        setSquarePorts(createdSq, 1, 1);
    }

}

function setSquarePorts(squareData, inputsCount, outputsCount) {
        if (squareData.color === '#ffffff') {
        inputsCount = 0;
        outputsCount = 1;
    } else if (squareData.color === '#000000') {
        inputsCount = 1;
        outputsCount = 0;
    } else if (squareData.color === '#ff0000') {
        inputsCount = 1;
    } else if (squareData.color === '#00ff00') {
        outputsCount = 1;
    }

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
    updateAllConnections();

}

// Вычисляет точные мировые координаты центра точки (порта)
function getPortWorldCenter(squareData, type, index) {
    const portEl = squareData.element.querySelector(`.port[data-type="${type}"][data-index="${index}"]`);
    if (!portEl) return null;

    const portRect = portEl.getBoundingClientRect();
    const centerClientX = portRect.left + portRect.width / 2;
    const centerClientY = portRect.top + portRect.height / 2;

    return screenToWorld(centerClientX, centerClientY);
}


// Формирует плавную линию без петель между двумя точками
function buildWirePathD(p1, p2) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;

    // Если выход правее входа (обратное соединение) — делаем аккуратный обход по вертикали
    if (dx < 0) {
        const offset = Math.min(60, Math.abs(dx) * 0.4 + 25);
        const midY = (p1.y + p2.y) / 2;
        return `M ${p1.x} ${p1.y} C ${p1.x + offset} ${p1.y}, ${p1.x + offset} ${midY}, ${(p1.x + p2.x) / 2} ${midY} S ${p2.x - offset} ${p2.y}, ${p2.x} ${p2.y}`;
    }

    // Стандартная плавная S-кривая слева направо
    const curveOffset = Math.max(30, dx * 0.45);
    return `M ${p1.x} ${p1.y} C ${p1.x + curveOffset} ${p1.y}, ${p2.x - curveOffset} ${p2.y}, ${p2.x} ${p2.y}`;
}


// Создаёт постоянное соединение от ВЫХОДА (out) ко ВХОДУ (in)
function createConnection(outSquareId, outIndex, inSquareId, inIndex) {
    // Проверяем, нет ли уже точно такого же дубликата провода
    const exists = connections.some(c =>
        c.fromSquareId === outSquareId &&
        c.fromPortIndex === outIndex &&
        c.toSquareId === inSquareId &&
        c.toPortIndex === inIndex
    );
    if (exists) return;

    const path = document.createElementNS(SVG_NS, 'path');
    path.classList.add('wire');
    path.title = 'Двойной клик — удалить провод';

    const connObj = {
        id: Date.now() + Math.random(),
        fromSquareId: outSquareId,
        fromPortIndex: outIndex,
        toSquareId: inSquareId,
        toPortIndex: inIndex,
        pathElement: path
    };

    // Удаление провода по двойному клику
    path.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        removeConnection(connObj.id);
    });

    svgLayer.appendChild(path);
    connections.push(connObj);
    updateAllConnections();
}

function removeConnection(connId) {
    const index = connections.findIndex(c => c.id === connId);
    if (index !== -1) {
        connections[index].pathElement.remove();
        connections.splice(index, 1);
    }
}

// Перерисовывает все провода (при движении, повороте или изменении портов)
function updateAllConnections() {
    for (let i = connections.length - 1; i >= 0; i--) {
        const conn = connections[i];
        const fromSq = squaresList.find(s => s.id === conn.fromSquareId);
        const toSq = squaresList.find(s => s.id === conn.toSquareId);

        if (!fromSq || !toSq) {
            conn.pathElement.remove();
            connections.splice(i, 1);
            continue;
        }

        const p1 = getPortWorldCenter(fromSq, 'out', conn.fromPortIndex);
        const p2 = getPortWorldCenter(toSq, 'in', conn.toPortIndex);

        if (!p1 || !p2) {
            // Если порт удалили при уменьшении количества входов/выходов
            conn.pathElement.remove();
            connections.splice(i, 1);
            continue;
        }

        conn.pathElement.setAttribute('d', buildWirePathD(p1, p2));
    }
}


function setCurrentColor(color) {
    currentColor = color;
}

function changeSelectedSquaresColor(newColor) {
    if (selectedSquares.length === 0) {
        alert('Сначала выберите квадрат в режиме «Курсор»!');
        return;
    }

    // Нельзя перекрашивать в белый или чёрный
    if (newColor === '#ffffff' || newColor === '#000000') return;

    selectedSquares.forEach(sq => {
        if (sq.color === '#ffffff' || sq.color === '#000000') return;
        if (sq.color === newColor) return;

        const prevInputs = sq.inputs || 1;
        const prevOutputs = sq.outputs || 1;

        sq.color = newColor;
        sq.element.style.backgroundColor = newColor;

        if (newColor === '#ff0000') {
            // Красный: 1 вход, а выходов берём столько, сколько раньше было входов
            setSquarePorts(sq, 1, prevInputs);
        } else if (newColor === '#00ff00') {
            // Зелёный: 1 выход, а входов берём столько, сколько раньше было выходов
            setSquarePorts(sq, prevOutputs, 1);
        }
    });

}



function rotateSelectedSquares(deltaAngle) {
    if (selectedSquares.length === 0) return;

    selectedSquares.forEach(sq => {
        sq.rotation = (sq.rotation || 0) + deltaAngle;
        sq.element.style.transform = `rotate(${sq.rotation}deg)`;
        updateAllConnections();
        setTimeout(updateAllConnections, 160);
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

    const isDrawClick = (mode === 'draw' && event.button === 0);
    const isSelectAction = (mode === 'select' && event.button === 0) || (mode === 'draw' && event.button === 2);

    if (!isDrawClick && !isSelectAction) return;

    if (workspace.contains(event.target)) {
        event.preventDefault();
    }

    if (isDrawClick && workspace.contains(event.target)) {
        deselectAllSquares();
        createSquare(event.clientX, event.clientY);
        return;
    }

    if (isSelectAction && workspace.contains(event.target)) {
	const portEl = event.target.closest('.port');
        if (portEl) {
            const parentSqEl = portEl.closest('.square');
            const sqData = squaresList.find(sq => sq.element === parentSqEl);
            if (sqData) {
                isConnecting = true;
                connectStartPort = {
                    squareId: sqData.id,
                    type: portEl.dataset.type,
                    index: parseInt(portEl.dataset.index, 10),
                    element: portEl
                };

                tempWirePath = document.createElementNS(SVG_NS, 'path');
                tempWirePath.classList.add('wire-temp');
                svgLayer.appendChild(tempWirePath);
            }
            return;
        }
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

    if (mode === 'select' || isDragging || isSelecting || isConnecting) {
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
	updateAllConnections();
        }

        if (isConnecting && connectStartPort && tempWirePath) {
            const startSq = squaresList.find(s => s.id === connectStartPort.squareId);
            const startPos = getPortWorldCenter(startSq, connectStartPort.type, connectStartPort.index);
            const mouseWorld = screenToWorld(event.clientX, event.clientY);

            if (startPos) {
                const d = connectStartPort.type === 'out'
                    ? buildWirePathD(startPos, mouseWorld)
                    : buildWirePathD(mouseWorld, startPos);
                tempWirePath.setAttribute('d', d);
            }
            return;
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
document.addEventListener('mouseup', function(event) {
 if (isConnecting) {
        const targetPortEl = event.target.closest('.port');
        if (targetPortEl && connectStartPort) {
            const targetSqEl = targetPortEl.closest('.square');
            const targetSq = squaresList.find(s => s.element === targetSqEl);
            const targetType = targetPortEl.dataset.type;
            const targetIndex = parseInt(targetPortEl.dataset.index, 10);

            if (targetSq && targetType !== connectStartPort.type) {
                if (connectStartPort.type === 'out') {
                    createConnection(connectStartPort.squareId, connectStartPort.index, targetSq.id, targetIndex);
                } else {
                    createConnection(targetSq.id, targetIndex, connectStartPort.squareId, connectStartPort.index);
                }
            }
        }

        if (tempWirePath) {
            tempWirePath.remove();
            tempWirePath = null;
        }
        isConnecting = false;
        connectStartPort = null;
    }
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
if ((event.key === 'Delete' || event.key === 'Backspace') && selectedSquares.length > 0) {
if (selectedSquares.length > 0) {
selectedSquares.forEach(sq => {
sq.element.remove();
const index = squaresList.findIndex(s => s.id === sq.id);
if (index !== -1) squaresList.splice(index, 1);
});
selectedSquares = [];
updateAllConnections();
}
}
if (selectedSquares.length > 0 && event.target.tagName !== 'INPUT') {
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

// Каждую секунду увеличиваем ресурсы в белых квадратах на (скорость_в_минуту / 60)
setInterval(() => {
    squaresList.forEach(sq => {
        if (sq.color === '#ffffff' && sq.resourceLabel) {
            sq.resources = (sq.resources || 0) + (sq.ratePerMinute || 0) / 60;
            // Округляем до 2 знаков после запятой (убирая лишние нули), чтобы видеть дробный прирост
            sq.resourceLabel.textContent = Number(sq.resources.toFixed(2));
        }
    });
}, 1000);