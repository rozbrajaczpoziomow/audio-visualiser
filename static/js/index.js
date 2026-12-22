const uploader = document.getElementById('audio-upload'); // <input type=file>
const playback = document.getElementById('playback'); // <audio>
const visualiser = document.getElementById('visualiser'); // <canvas>

const ctx = visualiser.getContext('2d');

function resizeVisualiser() {
    visualiser.width = window.innerWidth - 25;
}

window.addEventListener('resize', resizeVisualiser);
resizeVisualiser();

uploader.addEventListener('change', () => {
    if(playback.src.length !== 0) {
        URL.revokeObjectURL(playback.src);
        playback.src = '';
    }

    const file = uploader.files[0];
    if(file === undefined)
        return;

    playback.src = URL.createObjectURL(file);
});

let audioCtx = new AudioContext();
let analyser;
let data;

playback.addEventListener('play', () => {
    const src = audioCtx.createMediaElementSource(playback);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.7;
    data = new Float32Array(analyser.frequencyBinCount);
    src.connect(analyser);
    analyser.connect(audioCtx.destination);
    requestAnimationFrame(draw);
});

const offsetX = 20;
const zeroY = visualiser.height / 2;
let zeroDb = -30;
let dBScale = 30;

const zeroDbInput = document.getElementById('zero-db-input');
const scaleDbInput = document.getElementById('scale-db-input');
const logFirst = document.getElementById('first');
const logMid = document.getElementById('mid');
const logLast = document.getElementById('last');

zeroDbInput.addEventListener('input', () => {
    const value = zeroDbInput.valueAsNumber;
    if(Number.isFinite(value))
        zeroDb = value;
});
scaleDbInput.addEventListener('input', () => {
    const value = scaleDbInput.valueAsNumber;
    if(Number.isFinite(value))
        dBScale = value;
})

function draw() {
    analyser.getFloatFrequencyData(data);
    ctx.clearRect(offsetX / 2, 0, visualiser.width - offsetX / 2, visualiser.height);
    const width = (visualiser.width - offsetX) / data.length;
    const logpoints = [10, Math.trunc(data.length / 2), data.length - 10];
    for(let i = 0; i < data.length; ++i) {
        ctx.fillStyle = logpoints.includes(i)? 'red' : 'black';
        ctx.fillRect(offsetX / 2 + width * i, zeroY, width - 1, (data[i] - zeroDb) / dBScale * -(visualiser.height - zeroY));
    }

    const tr = d => `${d} | ${d - zeroDb} | ${(d - zeroDb) / dBScale} | ${((d - zeroDb) / dBScale * -(visualiser.height - zeroY))}`;

    logFirst.textContent = tr(data[logpoints[0]]);
    logMid.textContent = tr(data[logpoints[1]]);
    logLast.textContent = tr(data[logpoints[2]]);

    requestAnimationFrame(draw);
}

async function loadDefaultSong() {
    playback.src = 'audio/ud.opus';
}
document.addEventListener('keydown', ev => {
    if(ev.key === 'l')
        loadDefaultSong();
})
