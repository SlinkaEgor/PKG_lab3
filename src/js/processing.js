/**
 * Слой 3: Processing Layer (Algorithms)
 * Математические чистые функции фильтрации, сегментации и оптимизированные
 * алгоритмы пороговой обработки на базе Интегрального Изображения (SAT).
 */

class ImageProcessing {

    // ==========================================
    // 1. ИНТЕГРАЛЬНОЕ ИЗОБРАЖЕНИЕ (SAT)
    // ==========================================

    /**
     * Вычисление интегрального изображения (Summed-Area Table) и интеграла квадратов.
     * Сложность: O(W * H). Позволяет за O(1) считать сумму и сумму квадратов в окне.
     */
    static computeSAT(srcBuffer) {
        const w = srcBuffer.width;
        const h = srcBuffer.height;
        
        // Используем Float64Array во избежание переполнения
        const sat = new Float64Array(w * h);
        const satSq = new Float64Array(w * h);

        for (let y = 0; y < h; y++) {
            let rowSum = 0;
            let rowSqSum = 0;
            for (let x = 0; x < w; x++) {
                const val = srcBuffer.getGray(x, y);
                rowSum += val;
                rowSqSum += val * val;

                const prevSat = (y > 0) ? sat[(y - 1) * w + x] : 0;
                const prevSatSq = (y > 0) ? satSq[(y - 1) * w + x] : 0;

                sat[y * w + x] = prevSat + rowSum;
                satSq[y * w + x] = prevSatSq + rowSqSum;
            }
        }
        return { sat, satSq, width: w, height: h };
    }

    /**
     * Получение суммы значений в прямоугольном окне [x1, y1] - [x2, y2] за O(1)
     */
    static getRectSum(sat, w, x1, y1, x2, y2) {
        const A = (x1 > 0 && y1 > 0) ? sat[(y1 - 1) * w + (x1 - 1)] : 0;
        const B = (y1 > 0) ? sat[(y1 - 1) * w + x2] : 0;
        const C = (x1 > 0) ? sat[y2 * w + (x1 - 1)] : 0;
        const D = sat[y2 * w + x2];
        return D - B - C + A;
    }

    // ==========================================
    // 2. НИЗКОЧАСТОТНЫЕ СГЛАЖИВАЮЩИЕ ФИЛЬТРЫ
    // ==========================================

    /**
     * Разделяемый Бокс-Фильтр (Box Blur)
     * Свертка 2D реализована как 2 одномерных прохода: H-проход и V-проход.
     * Сложность O(K * N^2) вместо O(K^2 * N^2)
     */
    static boxBlur(srcBuffer, radius, edgeStrategy = 'clamp', onProgress = null) {
        const w = srcBuffer.width;
        const h = srcBuffer.height;
        const kSize = radius * 2 + 1;
        const tempBuffer = new PixelBuffer(w, h);
        const dstBuffer = new PixelBuffer(w, h);

        // Проход 1: По горизонтальным строкам
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                let rSum = 0, gSum = 0, bSum = 0;
                for (let k = -radius; k <= radius; k++) {
                    const idx = srcBuffer.getPixelIndex(x + k, y, edgeStrategy);
                    rSum += srcBuffer.data[idx];
                    gSum += srcBuffer.data[idx + 1];
                    bSum += srcBuffer.data[idx + 2];
                }
                tempBuffer.setPixel(x, y, Math.round(rSum / kSize), Math.round(gSum / kSize), Math.round(bSum / kSize));
            }
            if (onProgress && y % 10 === 0) onProgress(0.5 * (y / h));
        }

        // Проход 2: По вертикальным столбцам
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                let rSum = 0, gSum = 0, bSum = 0;
                for (let k = -radius; k <= radius; k++) {
                    const idx = tempBuffer.getPixelIndex(x, y + k, edgeStrategy);
                    rSum += tempBuffer.data[idx];
                    gSum += tempBuffer.data[idx + 1];
                    bSum += tempBuffer.data[idx + 2];
                }
                dstBuffer.setPixel(x, y, Math.round(rSum / kSize), Math.round(gSum / kSize), Math.round(bSum / kSize));
            }
            if (onProgress && y % 10 === 0) onProgress(0.5 + 0.5 * (y / h));
        }

        return dstBuffer;
    }

    /**
     * Разделяемый Фильтр Гаусса (Separable Gaussian Blur)
     */
    static gaussianBlur(srcBuffer, radius, sigma, edgeStrategy = 'clamp', onProgress = null) {
        const w = srcBuffer.width;
        const h = srcBuffer.height;

        // Генерация 1D ядра Гаусса
        const kSize = radius * 2 + 1;
        const kernel = new Float32Array(kSize);
        let kernelSum = 0;
        for (let i = -radius; i <= radius; i++) {
            const val = Math.exp(-(i * i) / (2 * sigma * sigma));
            kernel[i + radius] = val;
            kernelSum += val;
        }
        // Нормировка ядра
        for (let i = 0; i < kSize; i++) {
            kernel[i] /= kernelSum;
        }

        const tempBuffer = new PixelBuffer(w, h);
        const dstBuffer = new PixelBuffer(w, h);

        // Горизонтальный проход
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                let rAcc = 0, gAcc = 0, bAcc = 0;
                for (let k = -radius; k <= radius; k++) {
                    const idx = srcBuffer.getPixelIndex(x + k, y, edgeStrategy);
                    const weight = kernel[k + radius];
                    rAcc += srcBuffer.data[idx] * weight;
                    gAcc += srcBuffer.data[idx + 1] * weight;
                    bAcc += srcBuffer.data[idx + 2] * weight;
                }
                tempBuffer.setPixel(x, y, Math.round(rAcc), Math.round(gAcc), Math.round(bAcc));
            }
            if (onProgress && y % 10 === 0) onProgress(0.5 * (y / h));
        }

        // Вертикальный проход
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                let rAcc = 0, gAcc = 0, bAcc = 0;
                for (let k = -radius; k <= radius; k++) {
                    const idx = tempBuffer.getPixelIndex(x, y + k, edgeStrategy);
                    const weight = kernel[k + radius];
                    rAcc += tempBuffer.data[idx] * weight;
                    gAcc += tempBuffer.data[idx + 1] * weight;
                    bAcc += tempBuffer.data[idx + 2] * weight;
                }
                dstBuffer.setPixel(x, y, Math.round(rAcc), Math.round(gAcc), Math.round(bAcc));
            }
            if (onProgress && y % 10 === 0) onProgress(0.5 + 0.5 * (y / h));
        }

        return dstBuffer;
    }

    // ==========================================
    // 3. ГЛОБАЛЬНАЯ ПОРОГОВАЯ ОБРАБОТКА
    // ==========================================

    /**
     * Пороговая обработка по фиксированному порогу T
     */
    static manualThreshold(srcBuffer, threshold) {
        const dst = new PixelBuffer(srcBuffer.width, srcBuffer.height);
        for (let y = 0; y < srcBuffer.height; y++) {
            for (let x = 0; x < srcBuffer.width; x++) {
                const gray = srcBuffer.getGray(x, y);
                const val = (gray >= threshold) ? 255 : 0;
                dst.setPixel(x, y, val, val, val);
            }
        }
        return dst;
    }

    /**
     * Алгоритм Оцу (Otsu's Method) с максимизацией межклассовой дисперсии
     */
    static otsuThreshold(srcBuffer) {
        const histo = new Int32Array(256);
        const totalPixels = srcBuffer.width * srcBuffer.height;

        // Построение гистограммы яркости
        for (let y = 0; y < srcBuffer.height; y++) {
            for (let x = 0; x < srcBuffer.width; x++) {
                histo[srcBuffer.getGray(x, y)]++;
            }
        }

        let sumAll = 0;
        for (let t = 0; t < 256; t++) {
            sumAll += t * histo[t];
        }

        let sumBackground = 0;
        let weightBackground = 0;
        let maxVariance = -1;
        let bestThreshold = 0;

        for (let t = 0; t < 256; t++) {
            weightBackground += histo[t];
            if (weightBackground === 0) continue;

            const weightForeground = totalPixels - weightBackground;
            if (weightForeground === 0) break;

            sumBackground += t * histo[t];

            const meanBackground = sumBackground / weightBackground;
            const meanForeground = (sumAll - sumBackground) / weightForeground;

            // Формула межклассовой дисперсии sigma_B^2
            const varianceBetween = weightBackground * weightForeground * 
                Math.pow(meanBackground - meanForeground, 2);

            if (varianceBetween > maxVariance) {
                maxVariance = varianceBetween;
                bestThreshold = t;
            }
        }

        // Применяем оптимальный порог
        const dst = this.manualThreshold(srcBuffer, bestThreshold);
        dst.otsuT = bestThreshold; // сохраняем для вывода статистики
        return dst;
    }

    // ==========================================
    // 4. АДАПТИВНАЯ ПОРОГОВАЯ ОБРАБОТКА (ОПТИМИЗАЦИЯ С SAT)
    // ==========================================

    /**
     * Адаптивный метод Сауволы (Sauvola) с O(1) вычислением через SAT.
     * T = mean * [ 1 + k * (std / R_dyn - 1) ]
     */
    static sauvolaThreshold(srcBuffer, windowRadius, k = 0.2, R_dyn = 128, onProgress = null) {
        const w = srcBuffer.width;
        const h = srcBuffer.height;
        const dst = new PixelBuffer(w, h);
        const { sat, satSq } = this.computeSAT(srcBuffer);

        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const x1 = Math.max(0, x - windowRadius);
                const y1 = Math.max(0, y - windowRadius);
                const x2 = Math.min(w - 1, x + windowRadius);
                const y2 = Math.min(h - 1, y + windowRadius);

                const count = (x2 - x1 + 1) * (y2 - y1 + 1);

                const sum = this.getRectSum(sat, w, x1, y1, x2, y2);
                const sumSq = this.getRectSum(satSq, w, x1, y1, x2, y2);

                const mean = sum / count;
                const variance = Math.max(0, (sumSq / count) - (mean * mean));
                const std = Math.sqrt(variance);

                // Формула Сауволы
                const threshold = mean * (1.0 + k * (std / R_dyn - 1.0));
                const currentPixel = srcBuffer.getGray(x, y);

                const val = (currentPixel >= threshold) ? 255 : 0;
                dst.setPixel(x, y, val, val, val);
            }
            if (onProgress && y % 15 === 0) onProgress(y / h);
        }
        return dst;
    }

    /**
     * Адаптивное среднее (Adaptive Mean) через SAT: T = LocalMean - C
     */
    static adaptiveMeanThreshold(srcBuffer, windowRadius, C = 5, onProgress = null) {
        const w = srcBuffer.width;
        const h = srcBuffer.height;
        const dst = new PixelBuffer(w, h);
        const { sat } = this.computeSAT(srcBuffer);

        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const x1 = Math.max(0, x - windowRadius);
                const y1 = Math.max(0, y - windowRadius);
                const x2 = Math.min(w - 1, x + windowRadius);
                const y2 = Math.min(h - 1, y + windowRadius);

                const count = (x2 - x1 + 1) * (y2 - y1 + 1);
                const sum = this.getRectSum(sat, w, x1, y1, x2, y2);
                const mean = sum / count;

                const threshold = mean - C;
                const currentPixel = srcBuffer.getGray(x, y);

                const val = (currentPixel >= threshold) ? 255 : 0;
                dst.setPixel(x, y, val, val, val);
            }
            if (onProgress && y % 15 === 0) onProgress(y / h);
        }
        return dst;
    }

    // ==========================================
    // 5. ВСПОМОГАТЕЛЬНЫЕ МЕТОДЫ (ГИСТОГРАММА И СТАТИСТИКА)
    // ==========================================

    static computeStatsAndHisto(buffer) {
        const histo = new Int32Array(256);
        let sum = 0;
        let sumSq = 0;
        let minVal = 255;
        let maxVal = 0;
        const total = buffer.width * buffer.height;

        for (let y = 0; y < buffer.height; y++) {
            for (let x = 0; x < buffer.width; x++) {
                const val = buffer.getGray(x, y);
                histo[val]++;
                sum += val;
                sumSq += val * val;
                if (val < minVal) minVal = val;
                if (val > maxVal) maxVal = val;
            }
        }

        const mean = sum / total;
        const variance = Math.max(0, (sumSq / total) - (mean * mean));
        const stdDev = Math.sqrt(variance);

        return { histo, minVal, maxVal, mean, stdDev };
    }
}