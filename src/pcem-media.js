// PCem skips a disk change when its emulation thread stays busy for two seconds, and only shows a message.
// Turn that message into an error, so nothing records a change that did not happen.
export function reportSkippedChanges(emu) {
    for (const method of ['fddLoad', 'fddEject', 'cdLoad', 'cdEject']) {
        const change = emu[method].bind(emu);
        emu[method] = (...args) => {
            const { onMessage } = emu;
            let skipped = false;
            emu.onMessage = (title, ...details) => {
                if (title === 'Emulator not responding') skipped = true;
                else onMessage(title, ...details);
            };
            try { change(...args); }
            finally { emu.onMessage = onMessage; }
            if (skipped) throw new Error('The PC is busy, so the disk was not changed. Try again in a moment.');
        };
    }
}

export async function retryChange(change, attempts = 3, pause = 500) {
    for (let attempt = 1; ; attempt++) {
        try { return change(); }
        catch (error) {
            if (attempt === attempts) throw error;
            await new Promise(resolve => setTimeout(resolve, pause));
        }
    }
}
