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
    const file = uploader.files[0];
    if(file === undefined)
        return;

    URL.revokeObjectURL(playback.src); // this is fine to call even if src is invalid or not a data url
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

const zeroY = visualiser.height / 2;
let zeroDb = -60;
let dBScale = 30;

const zeroDbInput = document.getElementById('zero-db-input');
zeroDbInput.valueAsNumber = zeroDb;
const scaleDbInput = document.getElementById('scale-db-input');
scaleDbInput.valueAsNumber = dBScale;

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
    if(playback.paused)
        return;

    analyser.getFloatFrequencyData(data);
    ctx.clearRect(0, 0, visualiser.width, visualiser.height);
    const width = visualiser.width / data.length;
    const heightScale = (visualiser.height - zeroY) / dBScale;
    for(let i = 0; i < data.length; ++i) {
        const scaledHeight = (data[i] - zeroDb) * heightScale;
        ctx.fillRect(width * i, zeroY, width, -scaledHeight);
    }

    requestAnimationFrame(draw);
}

async function loadDefaultSong() {
    playback.src = 'audio/ud.opus';
}
document.addEventListener('keydown', ev => {
    if(ev.key === 'l')
        loadDefaultSong();
})
