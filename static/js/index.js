const uploader = document.getElementById('audio-upload'); // <input type=file>
const playback = document.getElementById('playback'); // <audio>
const visualiser = document.getElementById('visualiser'); // <canvas>
const mspdCounter = document.getElementById('mspd'); // <span> (mspd - milliseconds per draw)
// -- settings
const loopInput = document.getElementById('loop'); // <input type=checkbox>
const zeroDbInput = document.getElementById('zero-db-input'); // <input type=number>
const scaleDbInput = document.getElementById('scale-db-input'); // <input type=number>
const sampleCountMore = document.getElementById('sample-count-moar'); // <button>
const sampleCountDisplay = document.getElementById('sample-count'); // <span>
const sampleCountLess = document.getElementById('sample-count-less'); // <button>
const rangeMin = document.getElementById('range-min'); // <input type=number>
const rangeMax = document.getElementById('range-max'); // <input type=number>
const smoothingInput = document.getElementById('smoothing'); // <input type=range>

const ctx = visualiser.getContext('2d');

function resizeVisualiser() {
    visualiser.width = window.innerWidth - 25;
}

window.addEventListener('resize', resizeVisualiser);
resizeVisualiser();

uploader.addEventListener('change', () => {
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
    analyser.smoothingTimeConstant = 0.7;
    src.connect(analyser);
    analyser.connect(audioCtx.destination);
    rangeMax.max = audioCtx.sampleRate / 2;
    hzEnd = rangeMax.valueAsNumber = rangeMin.max = Math.min(rangeMax.valueAsNumber, rangeMax.max);
    hzStart = rangeMin.valueAsNumber = rangeMax.min = Math.min(rangeMin.valueAsNumber, rangeMin.max);
});

const zeroY = visualiser.height / 2;
let zeroDb = -70;
let dBScale = 30;
let sampleCount = 1024;
let hzStart = 0;
let hzEnd = 20000;

// always set these to prevent weird stuff in firefox when doing Ctrl+R
zeroDbInput.valueAsNumber = zeroDb;
scaleDbInput.valueAsNumber = dBScale;
sampleCountDisplay.textContent = (sampleCount / 2).toString();
rangeMin.valueAsNumber = rangeMax.min = hzStart;
rangeMax.valueAsNumber = rangeMin.max = hzEnd;
smoothingInput.valueAsNumber = 0.7;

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

function draw() {
    requestAnimationFrame(draw);

    if(playback.paused || analyser === undefined)
        return;

    const startedAt = performance.now();

    const hzPerSample = audioCtx.sampleRate / 2 / data.length;
    const startSample = Math.ceil(hzStart / hzPerSample);
    const endSample = Math.trunc(hzEnd / hzPerSample);
    const sampleCount = endSample - startSample + 1;
    analyser.getFloatFrequencyData(data);
    ctx.clearRect(0, 0, visualiser.width, visualiser.height);
    const width = visualiser.width / sampleCount;
    const heightScale = (visualiser.height - zeroY) / dBScale;
    for(let i = startSample; i <= endSample; ++i) {
        const scaledHeight = (data[i] - zeroDb) * heightScale;
        let percentage = scaledHeight / (visualiser.height - zeroY);
        if(scaledHeight < 0)
            percentage = 1.05 - Math.min(-percentage, 1);
        const primary = Math.min(255, percentage * 255);
        const secondary = Math.min(255, percentage > 0.3? percentage * 127 : 0);
        ctx.fillStyle = scaledHeight > 0? `rgb(${secondary} ${primary} 0)` : `rgb(0 ${secondary / 2} ${primary / 2})`;
        ctx.fillRect(width * (i - startSample), zeroY, width, -scaledHeight);
    }

    mspdCounter.textContent = `${performance.now() - startedAt} ms`;
}

playback.src = 'audio/ud.opus'; // temporary

requestAnimationFrame(draw);
