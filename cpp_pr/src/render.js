const electron = require('electron');
const remote = require('@electron/remote');
const desktopCapturer = electron.desktopCapturer || remote.desktopCapturer;
const { writeFile } = require('fs/promises');
const { dialog, Menu, getCurrentWindow } = remote;
const { pathToFileURL } = require('url');

if (!desktopCapturer) {
  console.error('desktopCapturer is unavailable. Make sure nodeIntegration is on and contextIsolation is false.');
}

const videoElement = document.getElementById('video');
const videoSelectBtn = document.getElementById('videoSelectBtn');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const openBtn = document.getElementById('openBtn');

let mediaRecorder;
const recordedChunks = [];
let currentStream;

videoSelectBtn.onclick = getVideoSources;
startBtn.onclick = () => {
  if (!mediaRecorder) return;
  recordedChunks.length = 0;
  mediaRecorder.start();
  startBtn.disabled = true;
  stopBtn.disabled = false;
  startBtn.textContent = 'Recording...';
};
stopBtn.onclick = () => {
  if (!mediaRecorder) return;
  mediaRecorder.stop();
  startBtn.disabled = false;
  stopBtn.disabled = true;
  startBtn.textContent = 'Start';
};
openBtn.onclick = openVideoFromDisk;

async function getVideoSources() {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['window', 'screen'],
      fetchWindowIcons: true,
    });

    const menu = Menu.buildFromTemplate(
      sources.map((source) => ({
        label: source.name,
        click: () => selectSource(source),
      }))
    );

    menu.popup({ window: getCurrentWindow() });
  } catch (err) {
    console.error('Failed to load sources:', err);
  }
}

async function selectSource(source) {
  videoSelectBtn.innerText = source.name;

  const constraints = {
    audio: false,
    video: {
      mandatory: {
        chromeMediaSource: 'desktop',
        chromeMediaSourceId: source.id,
      },
    },
  };

  if (currentStream) {
    currentStream.getTracks().forEach((track) => track.stop());
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    currentStream = stream;
    videoElement.srcObject = stream;
    await videoElement.play();

    const options = { mimeType: 'video/webm; codecs=vp9' };
    mediaRecorder = new MediaRecorder(stream, options);
    mediaRecorder.ondataavailable = handleDataAvailable;
    mediaRecorder.onstop = handleStop;

    startBtn.disabled = false;
  } catch (err) {
    console.error('Failed to getUserMedia:', err);
    startBtn.disabled = true;
  }
}

function handleDataAvailable(event) {
  if (event.data.size > 0) {
    recordedChunks.push(event.data);
  }
}

async function handleStop() {
  const blob = new Blob(recordedChunks, {
    type: 'video/webm; codecs=vp9',
  });

  const buffer = Buffer.from(await blob.arrayBuffer());
  const { filePath, canceled } = await dialog.showSaveDialog({
    buttonLabel: 'Save recording',
    defaultPath: `recording-${Date.now()}.webm`,
  });

  if (!canceled && filePath) {
    await writeFile(filePath, buffer);
  }

  recordedChunks.length = 0;
}

async function openVideoFromDisk() {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'WebM Video', extensions: ['webm'] }],
  });

  if (canceled || !filePaths || !filePaths.length) return;

  const videoPath = filePaths[0];
  if (currentStream) {
    currentStream.getTracks().forEach((track) => track.stop());
    currentStream = null;
  }

  videoElement.srcObject = null;
  videoElement.src = pathToFileURL(videoPath).href;
  await videoElement.play();
}
