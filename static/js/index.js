const uploader = document.getElementById('audio-upload'); // <input type=file>
const songPicker = document.getElementById('song-picker'); // <select>
const playback = document.getElementById('playback'); // <audio>
const visualiser = document.getElementById('visualiser'); // <canvas>
const mspdCounter = document.getElementById('mspd'); // <span> (mspd - milliseconds per draw)
// -- settings
const blackBg = document.getElementById('black-bg');
const modeSelect = document.getElementById('mode-select'); // <select>
const loopInput = document.getElementById('loop'); // <input type=checkbox>
const zeroDbInput = document.getElementById('zero-db-input'); // <input type=number>
const scaleDbInput = document.getElementById('scale-db-input'); // <input type=number>
const sampleCountMore = document.getElementById('sample-count-moar'); // <button>
const sampleCountDisplay = document.getElementById('sample-count'); // <span>
const sampleCountLess = document.getElementById('sample-count-less'); // <button>
const rangeMin = document.getElementById('range-min'); // <input type=number>
const rangeMax = document.getElementById('range-max'); // <input type=number>
const smoothingInput = document.getElementById('smoothing'); // <input type=range>

const canvasFont = '16px "Monocraft", "DejaVu Sans Mono", "Consolas", monospace';

const ctx = visualiser.getContext('2d');

function resizeVisualiser() {
    if(mode === 'circle') {
        visualiser.width = visualiser.height = Math.max(100, Math.min(window.innerWidth, window.innerHeight) - 250);
    } else {
        visualiser.width = window.innerWidth - 25;
        visualiser.height = 500;
    }
}

uploader.addEventListener('change', () => {
    songPicker.value = '';
    const file = uploader.files[0];
    if(file === undefined)
        return;

    URL.revokeObjectURL(playback.src); // this is fine to call even if src is invalid or not a data url
    playback.src = URL.createObjectURL(file);
});

let audioCtx = new AudioContext();
let analyser;
let data;

function updateSampleCount(by) {
    if(by !== 0) {
        sampleCount = 2 ** (Math.log2(sampleCount) + by);
        sampleCountDisplay.textContent = (sampleCount / 2).toString();
        sampleCountMore.disabled = sampleCount >= 32768;
        sampleCountLess.disabled = sampleCount <= 32;
    }
    analyser.fftSize = sampleCount;
    data = new Float32Array(analyser.frequencyBinCount);
}

playback.addEventListener('play', () => {
    const src = audioCtx.createMediaElementSource(playback);
    analyser = audioCtx.createAnalyser();
    updateSampleCount(0);
    analyser.smoothingTimeConstant = smoothingInput.valueAsNumber;
    src.connect(analyser);
    analyser.connect(audioCtx.destination);
    // update in case sample rate changes to a lower value (like 48kHz -> 44.1kHz or something ;p)
    rangeMax.max = audioCtx.sampleRate / 2;
    hzEnd = rangeMax.valueAsNumber = rangeMin.max = Math.min(rangeMax.valueAsNumber, rangeMax.max);
    hzStart = rangeMin.valueAsNumber = rangeMax.min = Math.min(rangeMin.valueAsNumber, rangeMin.max);
});

let mode = 'linear';
let zeroDb = -70;
let dBScale = 40;
let sampleCount = 2048;
let hzStart = 0;
let hzEnd = 20000;
let highlightX = -1;

// always set these to prevent weird stuff in firefox when doing Ctrl+R
blackBg.checked = true;
modeSelect.value = mode;
loopInput.checked = false;
zeroDbInput.valueAsNumber = zeroDb;
scaleDbInput.valueAsNumber = dBScale;
sampleCountDisplay.textContent = (sampleCount / 2).toString();
rangeMin.valueAsNumber = rangeMax.min = hzStart;
rangeMax.valueAsNumber = rangeMin.max = hzEnd;
smoothingInput.valueAsNumber = 0.8;

blackBg.addEventListener('input', () => {
    visualiser.style.backgroundColor = blackBg.checked? '' : 'unset';
});
modeSelect.addEventListener('input', () => {
    mode = modeSelect.value;
    resizeVisualiser();
});
loopInput.addEventListener('input', () => {
    playback.loop = loopInput.checked;
});
zeroDbInput.addEventListener('input', () => {
    const value = zeroDbInput.valueAsNumber;
    if(zeroDbInput.reportValidity() && Number.isFinite(value))
        zeroDb = value;
});
scaleDbInput.addEventListener('input', () => {
    const value = scaleDbInput.valueAsNumber;
    if(scaleDbInput.reportValidity() && Number.isFinite(value))
        dBScale = value;
});
sampleCountMore.addEventListener('click', () => {
    if(sampleCount < 32768)
        updateSampleCount(1);
});
sampleCountLess.addEventListener('click', () => {
    if(sampleCount > 32)
        updateSampleCount(-1)
});
rangeMin.addEventListener('input', () => {
    const value = rangeMin.valueAsNumber;
    if(rangeMin.reportValidity() && Number.isFinite(value)) {
        hzStart = rangeMax.min = value;
        hzEnd = Math.max(hzStart, hzEnd);
    }
});
rangeMax.addEventListener('input', () => {
    const value = rangeMax.valueAsNumber;
    if(rangeMax.reportValidity() && Number.isFinite(value)) {
        hzStart = Math.min(hzStart, hzEnd);
        hzEnd = rangeMin.max = value;
    }
});
smoothingInput.addEventListener('input', () => {
    analyser.smoothingTimeConstant = smoothingInput.valueAsNumber;
});
visualiser.addEventListener('mousemove', ev => {
    const bb = visualiser.getBoundingClientRect();
    highlightX = (ev.clientX - bb.left) / bb.width;
});
visualiser.addEventListener('mouseleave', () => {
    highlightX = -1;
});
songPicker.addEventListener('input', () => {
    const value = songPicker.value;
    if(value.length > 2) {
        const {fn, loop} = JSON.parse(value);
        loopInput.checked = playback.loop = loop || loopInput.checked;
        playback.pause();
        URL.revokeObjectURL(playback.src);
        playback.src = fn;
    }
});

window.addEventListener('resize', resizeVisualiser);
resizeVisualiser();

let spin = -Math.PI / 2;

function draw() {
    requestAnimationFrame(draw);

    if(playback.paused || analyser === undefined)
        return;

    const startedAt = performance.now();

    analyser.getFloatFrequencyData(data);

    const hzPerSample = audioCtx.sampleRate / 2 / data.length;
    const startSample = Math.ceil(hzStart / hzPerSample);
    const endSample = Math.trunc(hzEnd / hzPerSample);
    const sampleCount = endSample - startSample + 1;

    const width = (mode === 'circle'? 2 * Math.PI : visualiser.width) / sampleCount;
    const zeroY = visualiser.height / 2;
    const heightScale = (visualiser.height - zeroY) / dBScale;

    ctx.clearRect(0, 0, visualiser.width, visualiser.height);

    let avg = 0;

    for(let i = startSample; i <= endSample; ++i) {
        avg += data[i];
        const scaledHeight = (data[i] - zeroDb) * heightScale;
        let percentage = scaledHeight / (visualiser.height - zeroY);
        if(scaledHeight < 0)
            percentage = 1.05 - Math.min(-percentage, 1);

        const primary = Math.min(255, percentage * 255);
        const secondary = Math.min(255, percentage > 0.3? percentage * 127 : 0);
        ctx.fillStyle = scaledHeight > 0? `rgb(${secondary} ${primary} 0)` : `rgb(0 ${secondary / 2} ${primary / 2})`;

        if(mode === 'circle') {
            ctx.beginPath();
            ctx.moveTo(visualiser.width / 2, visualiser.height / 2);
            ctx.arc(visualiser.width / 2, visualiser.height / 2, Math.abs(scaledHeight), width * (i - startSample) + spin, width * (i - startSample + 1) + spin);
            ctx.moveTo(visualiser.width / 2, visualiser.height / 2);
            ctx.fill();
        } else
            ctx.fillRect(width * (i - startSample), zeroY, width + 1, -scaledHeight);
    }
    avg /= sampleCount;

    if(highlightX !== -1 && mode !== 'circle') {
        const highlightSample = Math.trunc(highlightX * sampleCount);
        ctx.fillStyle = '#44444466';
        ctx.fillRect(width * highlightSample, 0, width, visualiser.height);
        ctx.fillStyle = '#444444';
        ctx.font = canvasFont;
        ctx.fillText(`${Math.round(hzPerSample * (startSample + highlightSample))} Hz`, Math.min(visualiser.width - 100, width * highlightSample + 8), visualiser.height - 20);
    }

    if(mode !== 'circle') {
        ctx.fillStyle = '#ffffff33';
        ctx.font = canvasFont;
        ctx.fillText(`${zeroDb + dBScale} dB`, visualiser.width - 80, 16);
        ctx.fillText(`${zeroDb} dB`, visualiser.width - 80, zeroY + 8);
        ctx.fillText(`${zeroDb - dBScale} dB`, visualiser.width - 80, visualiser.height - 4);
    }

    if(mode === 'circle' && Number.isFinite(avg)) {
        spin += Math.PI / 960 * (zeroDb - avg);
        if(spin > Math.PI * 2)
            spin -= Math.PI * 2;
        else if(spin < Math.PI * 2)
            spin += Math.PI * 2;
    }

    mspdCounter.textContent = `${performance.now() - startedAt} ms`;
}

requestAnimationFrame(draw);

async function populateSongPicker() {
    try {
        const resp = await fetch('audio/data.json');
        if(!resp.ok) {
            console.error(resp);
            return;
        }

        const json = await resp.json();
        for(const song of json) {
            const option = document.createElement('option');
            option.textContent = song.name;
            option.value = JSON.stringify({loop: song.loop, fn: `audio/${song.filename}`});
            songPicker.appendChild(option);
        }
    } catch {} // non-critical code shouldn't throw and hang everything else
}

// noinspection JSIgnoredPromiseFromCall
populateSongPicker();
