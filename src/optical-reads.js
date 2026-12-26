import { cacheHostedReads, finishAfterCommand } from './disk-reads.js';

export function cacheHostedCd(emulator, image) {
    // ATAPI replaces the whole buffer on eject or disc swap.
    const buffer = emulator.v86?.cpu?.devices?.cdrom?.buffer;
    cacheHostedReads(buffer, image);
    finishAfterCommand(buffer);
}
