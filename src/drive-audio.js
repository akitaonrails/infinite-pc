const recordings = {
    hard: { file: 'hdd-seagate.wav', volume: 0.21, interval: 0.15, takes: 3 },
    floppy: { file: 'floppy-seek.wav', volume: 0.58, interval: 0.8, takes: 1 },
    optical: { file: 'cdrom-spin.wav', volume: 0.62, interval: 2.5, takes: 1 },
    'floppy-insert': { file: 'floppy-insert.wav', volume: 0.8, takes: 1, setting: 'floppy' },
    'floppy-eject': { file: 'floppy-eject.wav', volume: 0.8, takes: 1, setting: 'floppy' },
    'optical-insert': { file: 'cdrom-insert.wav', volume: 0.8, takes: 1, setting: 'optical' },
    'optical-eject': { file: 'cdrom-eject.wav', volume: 0.8, takes: 1, setting: 'optical' },
};

// Calls `resume` on input that lets a page play sound.
export function onSoundAllowed(page, resume) {
    for (const type of ['pointerup', 'keydown']) page.addEventListener(type, resume, { capture: true });
}

export function diskActivity(root) {
    const lamp = root.querySelector('.disk-light');
    const tracks = Object.fromEntries(Object.keys(recordings).map(kind => [kind, {
        enabled: false, lastPlayed: -Infinity, take: 0, sources: new Set(),
    }]));
    let timer;
    let audio;

    function stopTrack(track) {
        for (const source of track.sources) source.stop();
        track.sources.clear();
        track.lastPlayed = -Infinity;
    }

    function play(kind, delay = 0) {
        const track = tracks[kind];
        const recording = recordings[kind];
        if (!track.enabled || !track.buffer || audio.state !== 'running'
            || audio.currentTime - track.lastPlayed < (recording.interval || 0)) return 0;
        track.lastPlayed = audio.currentTime;
        const source = audio.createBufferSource();
        source.buffer = track.buffer;
        source.connect(track.gain);
        track.sources.add(source);
        source.onended = () => {
            track.sources.delete(source);
            source.disconnect();
        };
        const duration = track.buffer.duration / recording.takes;
        source.start(audio.currentTime + delay, track.take * duration, duration);
        track.take = (track.take + 1) % recording.takes;
        return duration;
    }

    return {
        setSound(enabled) {
            for (const [kind, track] of Object.entries(tracks)) {
                track.enabled = enabled[recordings[kind].setting || kind];
                if (!track.enabled) stopTrack(track);
            }
        },
        prepareSound() {
            if (!Object.values(tracks).some(track => track.enabled) || !window.AudioContext) return;
            try {
                audio ??= new AudioContext();
                audio.resume().catch(() => {});
                for (const [kind, track] of Object.entries(tracks)) {
                    if (!track.enabled || track.loading || track.buffer) continue;
                    const recording = recordings[kind];
                    if (!track.gain) {
                        track.gain = audio.createGain();
                        track.gain.gain.value = recording.volume;
                        track.gain.connect(audio.destination);
                    }
                    track.loading = fetch(`/assets/${recording.file}`).then(response => {
                        if (!response.ok) throw new Error('Drive sound unavailable.');
                        return response.arrayBuffer();
                    }).then(bytes => audio.decodeAudioData(bytes)).then(buffer => {
                        track.buffer = buffer;
                    }).catch(() => {}).finally(() => { track.loading = undefined; });
                }
            } catch {
                // Drive indicators still work when browser audio is unavailable.
            }
        },
        // Browsers keep sound off until the first click or key press, which can come after power-on.
        resumeSound() {
            if (audio?.state === 'suspended') audio.resume().catch(() => {});
        },
        pulse(kind = 'hard') {
            if (kind === 'hard') {
                clearTimeout(timer);
                lamp.classList.add('lit');
                timer = setTimeout(() => lamp.classList.remove('lit'), 160);
            }
            play(kind);
        },
        mediaMovement(drive, { ejected, inserted }) {
            const kind = drive === 'cdrom' ? 'optical' : 'floppy';
            const delay = ejected ? play(`${kind}-eject`) : 0;
            if (inserted) play(`${kind}-insert`, delay);
        },
        stop() {
            clearTimeout(timer);
            lamp.classList.remove('lit');
            for (const track of Object.values(tracks)) stopTrack(track);
        },
    };
}
