class PixelBuffer {
    constructor(width, height, data = null) {
        this.width = width;
        this.height = height;
        if (data && data instanceof Uint8ClampedArray && data.length === width * height * 4) {
            this.data = new Uint8ClampedArray(data);
        } else {
            this.data = new Uint8ClampedArray(width * height * 4);
        }
    }

    clone() {
        const copy = new PixelBuffer(this.width, this.height);
        copy.data.set(this.data);
        return copy;
    }

    getPixelIndex(x, y, strategy = 'clamp') {
        let rx = x;
        let ry = y;

        if (strategy === 'reflect') {
            if (rx < 0) rx = -rx - 1;
            if (rx >= this.width) rx = 2 * this.width - rx - 1;
            if (ry < 0) ry = -ry - 1;
            if (ry >= this.height) ry = 2 * this.height - ry - 1;

            rx = Math.max(0, Math.min(this.width - 1, rx));
            ry = Math.max(0, Math.min(this.height - 1, ry));
        } else {
            if (rx < 0) rx = 0;
            if (rx >= this.width) rx = this.width - 1;
            if (ry < 0) ry = 0;
            if (ry >= this.height) ry = this.height - 1;
        }

        return (ry * this.width + rx) * 4;
    }

    getGray(x, y, strategy = 'clamp') {
        const idx = this.getPixelIndex(x, y, strategy);
        const r = this.data[idx];
        const g = this.data[idx + 1];
        const b = this.data[idx + 2];
        return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    }

    setPixel(x, y, r, g, b, a = 255) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
        const idx = (y * this.width + x) * 4;
        this.data[idx] = r;
        this.data[idx + 1] = g;
        this.data[idx + 2] = b;
        this.data[idx + 3] = a;
    }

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