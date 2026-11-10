/**
 * Слой 1: Presentation Layer (UI & Application Controller)
 * Управляет событиями пользовательского интерфейса, синхронизирует элементы ввода,
 * осуществляет отрисовку Canvas и статистических гистограмм.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Canvas элементы
    const canvasSrc = document.getElementById('canvasSrc');
    const canvasDst = document.getElementById('canvasDst');
    const ctxSrc = canvasSrc.getContext('2d');
    const ctxDst = canvasDst.getContext('2d');

    const histoSrc = document.getElementById('histoSrc');
    const histoDst = document.getElementById('histoDst');

    // Элементы UI управления
    const fileInput = document.getElementById('fileInput');
    const edgeStrategy = document.getElementById('edgeStrategy');
    const algoGroup = document.getElementById('algoGroup');

    // Контейнеры параметров
    const blurParams = document.getElementById('blurParams');
    const globalThreshParams = document.getElementById('globalThreshParams');
    const adaptiveThreshParams = document.getElementById('adaptiveThreshParams');

    // Индикаторы и регуляторы
    const kernelRadius = document.getElementById('kernelRadius');
    const radiusVal = document.getElementById('radiusVal');
    const kernelSizeVal = document.getElementById('kernelSizeVal');
    const gaussSigma = document.getElementById('gaussSigma');
    const sigmaVal = document.getElementById('sigmaVal');

    const globalMethod = document.getElementById('globalMethod');
    const manualThreshGroup = document.getElementById('manualThreshGroup');
    const manualThreshold = document.getElementById('manualThreshold');
    const manualThreshVal = document.getElementById('manualThreshVal');

    const adaptWindow = document.getElementById('adaptWindow');
    const adaptWindowVal = document.getElementById('adaptWindowVal');
    const sauvolaK = document.getElementById('sauvolaK');
    const sauvolaKVal = document.getElementById('sauvolaKVal');
    const adaptC = document.getElementById('adaptC');
    const adaptCVal = document.getElementById('adaptCVal');

    const btnProcess = document.getElementById('btnProcess');
    const progressBar = document.getElementById('progressBar');
    const statusText = document.getElementById('statusText');

    const statsSrc = document.getElementById('statsSrc');
    const statsDst = document.getElementById('statsDst');

    // Текущие активные буферы
    let sourceBuffer = null;
    let processedBuffer = null;

    // =============== РЕГИСТРАЦИЯ СОБЫТИЙ UI ===============

    function updateParamVisibility() {
        blurParams.classList.add('hidden');
        globalThreshParams.classList.add('hidden');
        adaptiveThreshParams.classList.add('hidden');

        if (algoGroup.value === 'blur') {
            blurParams.classList.remove('hidden');
        } else if (algoGroup.value === 'global_thresh') {
            globalThreshParams.classList.remove('hidden');
            if (globalMethod.value === 'manual') {
                manualThreshGroup.classList.remove('hidden');
            } else {
                manualThreshGroup.classList.add('hidden');
            }
        } else if (algoGroup.value === 'adaptive_thresh') {
            adaptiveThreshParams.classList.remove('hidden');
        }
    }

    algoGroup.addEventListener('change', updateParamVisibility);
    globalMethod.addEventListener('change', updateParamVisibility);
    updateParamVisibility();

    // Связка слайдеров с текстовыми индикаторами
    kernelRadius.addEventListener('input', () => {
        radiusVal.textContent = kernelRadius.value;
        const size = parseInt(kernelRadius.value) * 2 + 1;
        kernelSizeVal.textContent = `${size}x${size}`;
    });
    gaussSigma.addEventListener('input', () => sigmaVal.textContent = gaussSigma.value);
    manualThreshold.addEventListener('input', () => manualThreshVal.textContent = manualThreshold.value);
    adaptWindow.addEventListener('input', () => adaptWindowVal.textContent = adaptWindow.value);
    sauvolaK.addEventListener('input', () => sauvolaKVal.textContent = sauvolaK.value);
    adaptC.addEventListener('input', () => adaptCVal.textContent = adaptC.value);

    // Загрузка пользовательского файла с валидацией расширения (.png, .jpg, .jpeg)
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const validTypes = ['image/png', 'image/jpeg', 'image/jpg'];
            const fileExt = file.name.split('.').pop().toLowerCase();
            
            if (!validTypes.includes(file.type) && !['png', 'jpg', 'jpeg'].includes(fileExt)) {
                alert('Ошибка: Допустимы только файлы форматов PNG и JPEG (.png, .jpg, .jpeg)!');
                fileInput.value = '';
                return;
            }

            const img = new Image();
            img.onload = () => loadImageToApp(img);
            img.onerror = () => {
                alert('Не удалось прочитать выбранный файл как изображение.');
            };
            img.src = URL.createObjectURL(file);
        }
    });

    btnProcess.addEventListener('click', runProcessing);

    // =============== ФУНКЦИИ ОБРАБОТКИ И ОТРИСОВКИ ===============

    function loadImageToApp(img) {
        canvasSrc.width = img.width;
        canvasSrc.height = img.height;
        canvasDst.width = img.width;
        canvasDst.height = img.height;

        ctxSrc.drawImage(img, 0, 0);
        const imgData = ctxSrc.getImageData(0, 0, img.width, img.height);
        
        sourceBuffer = new PixelBuffer(img.width, img.height, imgData.data);
        processedBuffer = null;

        // Очищаем правую область до обработки
        ctxDst.clearRect(0, 0, canvasDst.width, canvasDst.height);
        const ctxHistoDst = histoDst.getContext('2d');
        ctxHistoDst.fillStyle = "#ffffff";
        ctxHistoDst.fillRect(0, 0, histoDst.width, histoDst.height);
        statsDst.innerHTML = "";

        updateHistoAndStats(sourceBuffer, histoSrc, statsSrc);
        statusText.textContent = `Загружено изображение ${img.width}x${img.height}. Нажмите «Выполнить обработку».`;
    }

    function runProcessing() {
        if (!sourceBuffer) {
            alert('Сначала загрузите изображение PNG или JPEG!');
            return;
        }

        statusText.textContent = "Обработка...";
        progressBar.style.width = "0%";

        const updateProgress = (p) => {
            progressBar.style.width = `${Math.round(p * 100)}%`;
        };

        setTimeout(() => {
            const startTime = performance.now();
            const group = algoGroup.value;
            const strategy = edgeStrategy.value;

            if (group === 'blur') {
                const radius = parseInt(kernelRadius.value);
                const filter = document.getElementById('filterType').value;
                if (filter === 'box') {
                    processedBuffer = ImageProcessing.boxBlur(sourceBuffer, radius, strategy, updateProgress);
                } else {
                    const sigma = parseFloat(gaussSigma.value);
                    processedBuffer = ImageProcessing.gaussianBlur(sourceBuffer, radius, sigma, strategy, updateProgress);
                }
            } else if (group === 'global_thresh') {
                const method = globalMethod.value;
                if (method === 'otsu') {
                    processedBuffer = ImageProcessing.otsuThreshold(sourceBuffer);
                    statusText.textContent = `Оцу завершен. Порог T = ${processedBuffer.otsuT}`;
                } else {
                    const T = parseInt(manualThreshold.value);
                    processedBuffer = ImageProcessing.manualThreshold(sourceBuffer, T);
                }
                updateProgress(1.0);
            } else if (group === 'adaptive_thresh') {
                const method = document.getElementById('adaptiveMethod').value;
                const r = parseInt(adaptWindow.value);
                if (method === 'sauvola') {
                    const k = parseFloat(sauvolaK.value);
                    processedBuffer = ImageProcessing.sauvolaThreshold(sourceBuffer, r, k, 128, updateProgress);
                } else {
                    const C = parseInt(adaptC.value);
                    processedBuffer = ImageProcessing.adaptiveMeanThreshold(sourceBuffer, r, C, updateProgress);
                }
            }

            const endTime = performance.now();
            renderBufferToCanvas(processedBuffer, canvasDst, ctxDst);
            updateHistoAndStats(sourceBuffer, histoSrc, statsSrc);
            updateHistoAndStats(processedBuffer, histoDst, statsDst);
            
            progressBar.style.width = "100%";
            statusText.textContent = `Готово! Время: ${(endTime - startTime).toFixed(1)} мс`;
        }, 30);
    }

    function renderBufferToCanvas(buffer, canvas, ctx) {
        const imgData = ctx.createImageData(buffer.width, buffer.height);
        imgData.data.set(buffer.data);
        ctx.putImageData(imgData, 0, 0);
    }

    /**
     * Отрисовка гистограммы в графитовом стиле (#555555) без рамки и центральной линии.
     */
    function updateHistoAndStats(buffer, histoCanvas, statsEl) {
        if (!buffer) return;

        const { histo, minVal, maxVal, mean, stdDev } = ImageProcessing.computeStatsAndHisto(buffer);
        
        const ctx = histoCanvas.getContext('2d');
        const width = histoCanvas.width;
        const height = histoCanvas.height;

        const paddingX = 40;
        const paddingBottom = 38;
        const paddingTop = 20;
        
        const plotWidth = width - paddingX * 2;
        const plotHeight = height - paddingBottom - paddingTop;

        // Очистка фона
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);

        let maxCount = 0;
        for (let i = 0; i < 256; i++) {
            if (histo[i] > maxCount) maxCount = histo[i];
        }
        if (maxCount === 0) maxCount = 1;

        // Графитовый цвет столбцов
        ctx.fillStyle = "#555555";

        const barWidth = (plotWidth - 2) / 256;

        for (let i = 0; i < 256; i++) {
            if (histo[i] === 0) continue;

            const barHeight = (histo[i] / maxCount) * plotHeight;
            const x = paddingX + 1 + i * barWidth;
            const y = paddingTop + (plotHeight - barHeight);

            ctx.fillRect(x, y, Math.max(1, barWidth), barHeight);
        }

        // Нижняя горизонтальная ось X
        ctx.strokeStyle = "#a0aec0";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(paddingX, paddingTop + plotHeight);
        ctx.lineTo(paddingX + plotWidth, paddingTop + plotHeight);
        ctx.stroke();

        // Подписи под осью
        ctx.fillStyle = "#4a5568";
        ctx.font = "18px sans-serif";
        ctx.textAlign = "center";
        
        ctx.fillText("0", paddingX, height - 10);
        ctx.fillText("128", paddingX + plotWidth / 2, height - 10);
        ctx.fillText("255", paddingX + plotWidth, height - 10);

        // Статистика
        if (statsEl) {
            statsEl.innerHTML = `Min: <b>${minVal}</b> | Max: <b>${maxVal}</b><br>Mean: <b>${mean.toFixed(1)}</b> | σ: <b>${stdDev.toFixed(1)}</b>`;
        }
    }
});
