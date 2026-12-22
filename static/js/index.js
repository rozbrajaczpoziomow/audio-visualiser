const uploader = document.getElementById('audio-upload'); // <input type=file>
const playback = document.getElementById('playback'); // <audio>
const visualiser = document.getElementById('visualiser'); // <canvas>

const ctx = visualiser.getContext('2d');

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
    data = new Uint8Array(analyser.frequencyBinCount);
    src.connect(analyser);
    analyser.connect(audioCtx.destination);
    requestAnimationFrame(draw);
});

function draw() {
    analyser.getByteFrequencyData(data);
    ctx.clearRect(0, 0, visualiser.width, visualiser.height);
    const width = visualiser.width / data.length;
    console.log(data);
    for(let i = 0; i < data.length; ++i)
        ctx.fillRect(width * i, visualiser.height, width - 1, -(data[i] / 255) * visualiser.height);

    requestAnimationFrame(draw);
}
