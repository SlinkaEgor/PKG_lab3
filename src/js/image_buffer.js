/**
 * Слой 2: Memory & Pixel Access Layer (Buffer Wrapper)
 * Предоставляет честный низкоуровневый побайтовый доступ к пикселям в памяти,
 * абстрагирует адресацию пикселей и реализует стратегии краевой обработки (Clamp / Reflect).
 */

class PixelBuffer {
    constructor(width, height, data = null) {
        this.width = width;
        this.height = height;
        // Храним пиксели в стандартизированном формате Uint8ClampedArray (RGBA)
        if (data && data instanceof Uint8ClampedArray && data.length === width * height * 4) {
            this.data = new Uint8ClampedArray(data);
        } else {
            this.data = new Uint8ClampedArray(width * height * 4);
        }
    }

    // Создание глубокой копии буфера
    clone() {
        const copy = new PixelBuffer(this.width, this.height);
        copy.data.set(this.data);
        return copy;
    }

    /**
     * Прямое обращение к пикселю с учетом границы (Edge Padding Strategy)
     * @param {number} x - координата по горизонтали
     * @param {number} y - координата по вертикали
     * @param {string} strategy - 'clamp' или 'reflect'
     * @returns {number} Индекс в массиве data
     */
    getPixelIndex(x, y, strategy = 'clamp') {
        let rx = x;
        let ry = y;

        if (strategy === 'reflect') {
            // Стратегия Зеркального Отражения (Reflect)
            if (rx < 0) rx = -rx - 1;
            if (rx >= this.width) rx = 2 * this.width - rx - 1;
            if (ry < 0) ry = -ry - 1;
            if (ry >= this.height) ry = 2 * this.height - ry - 1;

            // Защитный зажим на случай вылета за рамки двойной отраженной границы
            rx = Math.max(0, Math.min(this.width - 1, rx));
            ry = Math.max(0, Math.min(this.height - 1, ry));
        } else {
            // Стратегия Дублирования Граничных Пикселей (Clamp)
            if (rx < 0) rx = 0;
            if (rx >= this.width) rx = this.width - 1;
            if (ry < 0) ry = 0;
            if (ry >= this.height) ry = this.height - 1;
        }

        return (ry * this.width + rx) * 4;
    }

    /**
     * Возвращает полутоновое значение яркости (Grayscale) в точке (x, y)
     * Вычисляется по стандарту ITU-R BT.601: Y = 0.299*R + 0.587*G + 0.114*B
     */
    getGray(x, y, strategy = 'clamp') {
        const idx = this.getPixelIndex(x, y, strategy);
        const r = this.data[idx];
        const g = this.data[idx + 1];
        const b = this.data[idx + 2];
        return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    }

    /**
     * Установка значений пикселя в формате RGBA
     */
    setPixel(x, y, r, g, b, a = 255) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
        const idx = (y * this.width + x) * 4;
        this.data[idx] = r;
        this.data[idx + 1] = g;
        this.data[idx + 2] = b;
        this.data[idx + 3] = a;
    }

    /**
     * Преобразование всего изображения в оттенки серого (Grayscale)
     */
    toGrayscale() {
        for (let i = 0; i < this.data.length; i += 4) {
            const r = this.data[i];
            const g = this.data[i + 1];
            const b = this.data[i + 2];
            const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
            this.data[i] = gray;
            this.data[i + 1] = gray;
            this.data[i + 2] = gray;
        }
    }
}