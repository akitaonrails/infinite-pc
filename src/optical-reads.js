import { cacheHostedReads } from './disk-reads.js';

export function cacheHostedCd(emulator, image) {
    // ATAPI replaces the whole buffer on eject or disc swap.
    cacheHostedReads(emulator.v86?.cpu?.devices?.cdrom?.buffer, image);
}
